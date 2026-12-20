#pragma once

#include "ProjectData.h"
#include "ProjectDatabase.h"

#include <QAbstractListModel>
#include <QObject>
#include <QTimer>
#include <vector>

namespace mova {

class MediaLibraryModel;
class TimelineModel;

class RecentProjectsModel : public QAbstractListModel {
    Q_OBJECT
public:
    enum Roles {
        IdRole = Qt::UserRole + 1,
        NameRole,
        FilePathRole,
        ResolutionRole,
        FrameRateRole,
        UpdatedAtRole
    };

    explicit RecentProjectsModel(QObject *parent = nullptr);
    int rowCount(const QModelIndex &parent = QModelIndex()) const override;
    QVariant data(const QModelIndex &index, int role = Qt::DisplayRole) const override;
    QHash<int, QByteArray> roleNames() const override;

    void setProjects(std::vector<ProjectMetadata> items);

private:
    std::vector<ProjectMetadata> m_items;
};

class ProjectManager : public QObject {
    Q_OBJECT
    Q_PROPERTY(bool hasOpenProject READ hasOpenProject NOTIFY projectChanged)
    Q_PROPERTY(QString projectName READ projectName NOTIFY projectChanged)
    Q_PROPERTY(QString projectFilePath READ projectFilePath NOTIFY projectChanged)
    Q_PROPERTY(int width READ width NOTIFY projectChanged)
    Q_PROPERTY(int height READ height NOTIFY projectChanged)
    Q_PROPERTY(double frameRate READ frameRate NOTIFY projectChanged)
    Q_PROPERTY(bool dirty READ isDirty NOTIFY dirtyChanged)
    Q_PROPERTY(QString lastError READ lastError NOTIFY errorOccurred)
    Q_PROPERTY(QObject* recentProjectsModel READ recentProjectsModel CONSTANT)

public:
    explicit ProjectManager(MediaLibraryModel *media, TimelineModel *timeline, QObject *parent = nullptr);

    bool hasOpenProject() const { return m_hasOpenProject; }
    QString projectName() const { return m_current.name; }
    QString projectFilePath() const { return m_current.filePath; }
    int width() const { return m_current.width; }
    int height() const { return m_current.height; }
    double frameRate() const { return m_current.frameRate; }
    bool isDirty() const { return m_dirty; }
    QString lastError() const { return m_lastError; }
    QObject *recentProjectsModel() { return &m_recentModel; }

    void setAutoSaveIntervalSec(int seconds);
    void markDirty();

    Q_INVOKABLE bool createProject(const QString &name, const QString &directory, int width, int height, double fps);
    Q_INVOKABLE bool openProject(const QString &filePath);
    Q_INVOKABLE bool saveProject();
    Q_INVOKABLE void closeProject();
    Q_INVOKABLE void refreshRecentProjects();

signals:
    void projectChanged();
    void dirtyChanged();
    void errorOccurred(const QString &message);
    void projectSaved();

private:
    MediaLibraryModel *m_media = nullptr;
    TimelineModel *m_timeline = nullptr;
    ProjectDatabase m_db;
    ProjectMetadata m_current;
    RecentProjectsModel m_recentModel;
    QTimer m_autoSaveTimer;
    bool m_hasOpenProject = false;
    bool m_dirty = false;
    QString m_lastError;
};

} // namespace mova
