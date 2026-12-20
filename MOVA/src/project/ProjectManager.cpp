#include "ProjectManager.h"
#include "../media/MediaLibraryModel.h"
#include "../timeline/TimelineModel.h"

#include <QDir>
#include <QFileInfo>
#include <QRegularExpression>
#include <QUrl>
#include <QUuid>
#include <algorithm>

namespace mova {

RecentProjectsModel::RecentProjectsModel(QObject *parent)
    : QAbstractListModel(parent)
{
}

int RecentProjectsModel::rowCount(const QModelIndex &parent) const
{
    if (parent.isValid()) return 0;
    return static_cast<int>(m_items.size());
}

QVariant RecentProjectsModel::data(const QModelIndex &index, int role) const
{
    if (!index.isValid() || index.row() < 0 || index.row() >= static_cast<int>(m_items.size())) {
        return {};
    }
    const auto &p = m_items[static_cast<size_t>(index.row())];
    switch (role) {
    case IdRole: return p.id;
    case NameRole: return p.name;
    case FilePathRole: return p.filePath;
    case ResolutionRole: return p.resolutionLabel();
    case FrameRateRole: return p.frameRate;
    case UpdatedAtRole: return p.updatedAt.toString(QStringLiteral("yyyy-MM-dd HH:mm"));
    default: return {};
    }
}

QHash<int, QByteArray> RecentProjectsModel::roleNames() const
{
    return {
        {IdRole, "projectId"},
        {NameRole, "name"},
        {FilePathRole, "filePath"},
        {ResolutionRole, "resolution"},
        {FrameRateRole, "frameRate"},
        {UpdatedAtRole, "updatedAt"}
    };
}

void RecentProjectsModel::setProjects(std::vector<ProjectMetadata> items)
{
    beginResetModel();
    m_items = std::move(items);
    endResetModel();
}

ProjectManager::ProjectManager(MediaLibraryModel *media, TimelineModel *timeline, QObject *parent)
    : QObject(parent)
    , m_media(media)
    , m_timeline(timeline)
{
    m_autoSaveTimer.setInterval(120 * 1000);
    connect(&m_autoSaveTimer, &QTimer::timeout, this, [this]() {
        if (m_hasOpenProject && m_dirty) {
            saveProject();
        }
    });
    refreshRecentProjects();
}

void ProjectManager::setAutoSaveIntervalSec(int seconds)
{
    m_autoSaveTimer.setInterval(std::max(30, seconds) * 1000);
}

void ProjectManager::markDirty()
{
    if (!m_dirty) {
        m_dirty = true;
        emit dirtyChanged();
    }
}

bool ProjectManager::createProject(const QString &name, const QString &directory, int width, int height, double fps)
{
    const QString trimmedName = name.trimmed().isEmpty() ? QStringLiteral("Untitled MOVA Project") : name.trimmed();
    QString cleanDir = directory.trimmed();
    if (cleanDir.startsWith(QStringLiteral("file:///"))) {
        cleanDir = QUrl(cleanDir).toLocalFile();
    }
    if (cleanDir.isEmpty()) {
        m_lastError = QStringLiteral("Project directory cannot be empty.");
        emit errorOccurred(m_lastError);
        return false;
    }

    QDir().mkpath(cleanDir);
    QString safeFileName = trimmedName;
    safeFileName.replace(QRegularExpression(QStringLiteral("[^a-zA-Z0-9_\\-\\s]")), QStringLiteral("_"));
    const QString fullPath = QDir(cleanDir).filePath(safeFileName + QStringLiteral(".movaproj"));

    QString err;
    if (!m_db.openProjectFile(fullPath, &err)) {
        m_lastError = err;
        emit errorOccurred(m_lastError);
        return false;
    }

    ProjectMetadata meta;
    meta.id = QUuid::createUuid().toString(QUuid::WithoutBraces);
    meta.name = trimmedName;
    meta.filePath = fullPath;
    meta.width = width > 0 ? width : 1920;
    meta.height = height > 0 ? height : 1080;
    meta.frameRate = fps > 0 ? fps : 30.0;
    meta.createdAt = QDateTime::currentDateTimeUtc();
    meta.updatedAt = meta.createdAt;

    if (!m_db.saveMetadata(meta, &err)) {
        m_lastError = err;
        emit errorOccurred(m_lastError);
        return false;
    }

    if (m_media) m_media->clear();
    if (m_timeline) m_timeline->resetToDefaultTracks();

    m_current = meta;
    m_hasOpenProject = true;
    m_dirty = false;
    ProjectDatabase::registerRecentProject(m_current);
    refreshRecentProjects();
    m_autoSaveTimer.start();

    emit projectChanged();
    emit dirtyChanged();
    return true;
}

bool ProjectManager::openProject(const QString &filePath)
{
    QString localPath = filePath;
    if (localPath.startsWith(QStringLiteral("file:///"))) {
        localPath = QUrl(localPath).toLocalFile();
    }

    if (!QFileInfo::exists(localPath)) {
        m_lastError = QStringLiteral("Project file does not exist: ") + localPath;
        emit errorOccurred(m_lastError);
        return false;
    }

    QString err;
    if (!m_db.openProjectFile(localPath, &err)) {
        m_lastError = err;
        emit errorOccurred(m_lastError);
        return false;
    }

    ProjectMetadata meta;
    if (!m_db.loadMetadata(meta, &err)) {
        m_lastError = err;
        emit errorOccurred(m_lastError);
        return false;
    }
    meta.filePath = localPath;

    if (m_media) {
        m_media->loadItems(m_db.loadMediaItems());
    }
    if (m_timeline) {
        m_timeline->resetToDefaultTracks();
        auto tracks = m_db.loadTimelineTracks();
        if (!tracks.empty()) {
            m_timeline->loadTracks(std::move(tracks));
        }
        m_timeline->loadClips(m_db.loadTimelineClips());
    }

    m_current = meta;
    m_hasOpenProject = true;
    m_dirty = false;
    ProjectDatabase::registerRecentProject(m_current);
    refreshRecentProjects();
    m_autoSaveTimer.start();

    emit projectChanged();
    emit dirtyChanged();
    return true;
}

bool ProjectManager::saveProject()
{
    if (!m_hasOpenProject || !m_db.isOpen()) {
        return false;
    }

    m_current.updatedAt = QDateTime::currentDateTimeUtc();
    QString err;
    if (!m_db.saveMetadata(m_current, &err)) {
        m_lastError = err;
        emit errorOccurred(m_lastError);
        return false;
    }
    if (m_media && !m_db.saveMediaItems(m_media->allItems(), &err)) {
        m_lastError = err;
        emit errorOccurred(m_lastError);
        return false;
    }
    if (m_timeline && !m_db.saveTimelineTracks(m_timeline->allTracks(), &err)) {
        m_lastError = err;
        emit errorOccurred(m_lastError);
        return false;
    }
    if (m_timeline && !m_db.saveTimelineClips(m_timeline->allClips(), &err)) {
        m_lastError = err;
        emit errorOccurred(m_lastError);
        return false;
    }

    ProjectDatabase::registerRecentProject(m_current);
    refreshRecentProjects();
    m_dirty = false;
    emit dirtyChanged();
    emit projectSaved();
    return true;
}

void ProjectManager::closeProject()
{
    m_autoSaveTimer.stop();
    m_db.close();
    m_hasOpenProject = false;
    m_dirty = false;
    m_current = {};
    if (m_media) m_media->clear();
    if (m_timeline) m_timeline->resetToDefaultTracks();
    emit projectChanged();
    emit dirtyChanged();
}

void ProjectManager::refreshRecentProjects()
{
    m_recentModel.setProjects(ProjectDatabase::loadRecentProjects(12));
}

} // namespace mova
