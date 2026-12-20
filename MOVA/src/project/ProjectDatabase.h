#pragma once

#include "ProjectData.h"
#include "../media/MediaItem.h"
#include "../timeline/TimelineTypes.h"

#include <QSqlDatabase>
#include <QString>
#include <vector>

namespace mova {

class ProjectDatabase {
public:
    ProjectDatabase();
    ~ProjectDatabase();

    bool openProjectFile(const QString &dbFilePath, QString *errorOut = nullptr);
    void close();
    bool isOpen() const;

    bool saveMetadata(const ProjectMetadata &meta, QString *errorOut = nullptr);
    bool loadMetadata(ProjectMetadata &metaOut, QString *errorOut = nullptr);

    bool saveMediaItems(const std::vector<MediaItem> &items, QString *errorOut = nullptr);
    std::vector<MediaItem> loadMediaItems() const;

    bool saveTimelineTracks(const std::vector<TimelineTrack> &tracks, QString *errorOut = nullptr);
    std::vector<TimelineTrack> loadTimelineTracks() const;

    bool saveTimelineClips(const std::vector<TimelineClip> &clips, QString *errorOut = nullptr);
    std::vector<TimelineClip> loadTimelineClips() const;

    // Global recent-projects SQLite index inside AppDataLocation
    static bool registerRecentProject(const ProjectMetadata &meta);
    static std::vector<ProjectMetadata> loadRecentProjects(int limit = 12);

private:
    bool ensureSchema(QString *errorOut);
    static QSqlDatabase openRecentRegistryDb();

    QString m_connectionName;
};

} // namespace mova
