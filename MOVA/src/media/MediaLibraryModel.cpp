#include "MediaLibraryModel.h"
#include "FFmpegProbe.h"

#include <QFileInfo>
#include <algorithm>

namespace mova {

MediaLibraryModel::MediaLibraryModel(QObject *parent)
    : QAbstractListModel(parent)
{
}

int MediaLibraryModel::rowCount(const QModelIndex &parent) const
{
    if (parent.isValid()) return 0;
    return static_cast<int>(m_visibleIndices.size());
}

QVariant MediaLibraryModel::data(const QModelIndex &index, int role) const
{
    if (!index.isValid() || index.row() < 0 || index.row() >= static_cast<int>(m_visibleIndices.size())) {
        return {};
    }

    const MediaItem &item = m_allItems[m_visibleIndices[static_cast<size_t>(index.row())]];
    switch (role) {
    case IdRole: return item.id;
    case NameRole: return item.name;
    case FilePathRole: return item.filePath;
    case FileUrlRole: return QUrl::fromLocalFile(item.filePath);
    case CategoryRole: return item.category;
    case DurationMsRole: return static_cast<qint64>(item.durationMs);
    case DurationTextRole: return formatDuration(item.durationMs);
    case ResolutionRole:
        return (item.width > 0 && item.height > 0)
            ? QStringLiteral("%1x%2").arg(item.width).arg(item.height)
            : QStringLiteral("Audio");
    case CodecRole: return item.codec;
    case ThumbnailUrlRole:
        return item.thumbnailPath.isEmpty() ? QUrl() : QUrl::fromLocalFile(item.thumbnailPath);
    default: return {};
    }
}

QHash<int, QByteArray> MediaLibraryModel::roleNames() const
{
    return {
        {IdRole, "mediaId"},
        {NameRole, "name"},
        {FilePathRole, "filePath"},
        {FileUrlRole, "fileUrl"},
        {CategoryRole, "category"},
        {DurationMsRole, "durationMs"},
        {DurationTextRole, "durationText"},
        {ResolutionRole, "resolution"},
        {CodecRole, "codec"},
        {ThumbnailUrlRole, "thumbnailUrl"}
    };
}

void MediaLibraryModel::setCategoryFilter(const QString &category)
{
    if (m_categoryFilter == category) return;
    m_categoryFilter = category;
    rebuildVisibleIndices();
    emit filterChanged();
}

void MediaLibraryModel::setSearchQuery(const QString &query)
{
    if (m_searchQuery == query) return;
    m_searchQuery = query;
    rebuildVisibleIndices();
    emit filterChanged();
}

void MediaLibraryModel::importFiles(const QList<QUrl> &fileUrls)
{
    bool added = false;
    for (const QUrl &url : fileUrls) {
        const QString local = url.isLocalFile() ? url.toLocalFile() : url.toString();
        if (!QFileInfo::exists(local)) continue;
        m_allItems.push_back(FFmpegProbe::inspectFile(local));
        added = true;
    }

    if (added) {
        rebuildVisibleIndices();
        emit libraryChanged();
    }
}

void MediaLibraryModel::removeItem(const QString &mediaId)
{
    auto it = std::remove_if(m_allItems.begin(), m_allItems.end(),
        [&](const MediaItem &m) { return m.id == mediaId; });
    if (it != m_allItems.end()) {
        m_allItems.erase(it, m_allItems.end());
        rebuildVisibleIndices();
        emit libraryChanged();
    }
}

QVariantMap MediaLibraryModel::getItemById(const QString &mediaId) const
{
    for (const auto &item : m_allItems) {
        if (item.id == mediaId) {
            return {
                {QStringLiteral("id"), item.id},
                {QStringLiteral("name"), item.name},
                {QStringLiteral("filePath"), item.filePath},
                {QStringLiteral("fileUrl"), QUrl::fromLocalFile(item.filePath)},
                {QStringLiteral("category"), item.category},
                {QStringLiteral("durationMs"), static_cast<qint64>(item.durationMs)},
                {QStringLiteral("width"), item.width},
                {QStringLiteral("height"), item.height}
            };
        }
    }
    return {};
}

void MediaLibraryModel::loadItems(std::vector<MediaItem> items)
{
    m_allItems = std::move(items);
    rebuildVisibleIndices();
    emit libraryChanged();
}

void MediaLibraryModel::clear()
{
    m_allItems.clear();
    rebuildVisibleIndices();
    emit libraryChanged();
}

void MediaLibraryModel::rebuildVisibleIndices()
{
    beginResetModel();
    m_visibleIndices.clear();
    const QString needle = m_searchQuery.trimmed().toLower();
    for (size_t i = 0; i < m_allItems.size(); ++i) {
        const auto &item = m_allItems[i];
        if (m_categoryFilter != QStringLiteral("all") && item.category != m_categoryFilter) {
            continue;
        }
        if (!needle.isEmpty() && !item.name.toLower().contains(needle)) {
            continue;
        }
        m_visibleIndices.push_back(i);
    }
    endResetModel();
}

QString MediaLibraryModel::formatDuration(int64_t ms)
{
    const int64_t totalSec = std::max<int64_t>(0, ms / 1000);
    const int mins = static_cast<int>(totalSec / 60);
    const int secs = static_cast<int>(totalSec % 60);
    return QStringLiteral("%1:%2")
        .arg(mins, 2, 10, QLatin1Char('0'))
        .arg(secs, 2, 10, QLatin1Char('0'));
}

} // namespace mova
