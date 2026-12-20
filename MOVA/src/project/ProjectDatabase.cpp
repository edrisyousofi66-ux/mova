#include "ProjectDatabase.h"

#include <QDir>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QSqlError>
#include <QSqlQuery>
#include <QStandardPaths>
#include <QUuid>

namespace mova {

ProjectDatabase::ProjectDatabase()
    : m_connectionName(QStringLiteral("mova_proj_") + QUuid::createUuid().toString(QUuid::WithoutBraces))
{
}

ProjectDatabase::~ProjectDatabase()
{
    close();
}

bool ProjectDatabase::openProjectFile(const QString &dbFilePath, QString *errorOut)
{
    close();

    QSqlDatabase db = QSqlDatabase::addDatabase(QStringLiteral("QSQLITE"), m_connectionName);
    db.setDatabaseName(dbFilePath);

    if (!db.open()) {
        if (errorOut) *errorOut = db.lastError().text();
        return false;
    }

    return ensureSchema(errorOut);
}

void ProjectDatabase::close()
{
    if (QSqlDatabase::contains(m_connectionName)) {
        {
            QSqlDatabase db = QSqlDatabase::database(m_connectionName, false);
            if (db.isOpen()) {
                db.close();
            }
        }
        QSqlDatabase::removeDatabase(m_connectionName);
    }
}

bool ProjectDatabase::isOpen() const
{
    if (!QSqlDatabase::contains(m_connectionName)) return false;
    return QSqlDatabase::database(m_connectionName, false).isOpen();
}

bool ProjectDatabase::ensureSchema(QString *errorOut)
{
    QSqlDatabase db = QSqlDatabase::database(m_connectionName);
    QSqlQuery q(db);

    const QStringList statements = {
        QStringLiteral(
            "CREATE TABLE IF NOT EXISTS project_meta ("
            "  id TEXT PRIMARY KEY,"
            "  name TEXT NOT NULL,"
            "  width INTEGER NOT NULL,"
            "  height INTEGER NOT NULL,"
            "  frame_rate REAL NOT NULL,"
            "  created_at TEXT NOT NULL,"
            "  updated_at TEXT NOT NULL"
            ");"
        ),
        QStringLiteral(
            "CREATE TABLE IF NOT EXISTS media_items ("
            "  id TEXT PRIMARY KEY,"
            "  name TEXT NOT NULL,"
            "  file_path TEXT NOT NULL,"
            "  category TEXT NOT NULL,"
            "  duration_ms INTEGER NOT NULL,"
            "  width INTEGER NOT NULL,"
            "  height INTEGER NOT NULL,"
            "  codec TEXT,"
            "  thumbnail_path TEXT"
            ");"
        ),
        QStringLiteral(
            "CREATE TABLE IF NOT EXISTS timeline_tracks ("
            "  track_index INTEGER PRIMARY KEY,"
            "  id TEXT NOT NULL,"
            "  name TEXT NOT NULL,"
            "  type TEXT NOT NULL,"
            "  muted INTEGER NOT NULL DEFAULT 0,"
            "  locked INTEGER NOT NULL DEFAULT 0,"
            "  hidden INTEGER NOT NULL DEFAULT 0"
            ");"
        ),
        QStringLiteral(
            "CREATE TABLE IF NOT EXISTS timeline_clips ("
            "  id TEXT PRIMARY KEY,"
            "  media_id TEXT,"
            "  group_id TEXT,"
            "  name TEXT NOT NULL,"
            "  track_index INTEGER NOT NULL,"
            "  track_type TEXT NOT NULL,"
            "  start_ms INTEGER NOT NULL,"
            "  in_point_ms INTEGER NOT NULL DEFAULT 0,"
            "  duration_ms INTEGER NOT NULL,"
            "  effect_id TEXT NOT NULL DEFAULT 'none',"
            "  pos_x REAL NOT NULL DEFAULT 0.0,"
            "  pos_y REAL NOT NULL DEFAULT 0.0,"
            "  scale REAL NOT NULL DEFAULT 100.0,"
            "  rotation REAL NOT NULL DEFAULT 0.0,"
            "  opacity REAL NOT NULL DEFAULT 100.0,"
            "  volume REAL NOT NULL DEFAULT 100.0,"
            "  text_content TEXT,"
            "  transition_json TEXT,"
            "  keyframes_json TEXT"
            ");"
        )
    };

    for (const QString &sql : statements) {
        if (!q.exec(sql)) {
            if (errorOut) *errorOut = q.lastError().text();
            return false;
        }
    }

    // Safe forward migration for existing .movaproj SQLite files
    const QStringList migrations = {
        QStringLiteral("ALTER TABLE timeline_clips ADD COLUMN group_id TEXT"),
        QStringLiteral("ALTER TABLE timeline_clips ADD COLUMN in_point_ms INTEGER NOT NULL DEFAULT 0"),
        QStringLiteral("ALTER TABLE timeline_clips ADD COLUMN effect_id TEXT NOT NULL DEFAULT 'none'"),
        QStringLiteral("ALTER TABLE timeline_clips ADD COLUMN transition_json TEXT"),
        QStringLiteral("ALTER TABLE timeline_clips ADD COLUMN keyframes_json TEXT")
    };
    for (const QString &alterSql : migrations) {
        q.exec(alterSql); // Ignore duplicate column error if already migrated
    }
    return true;
}

bool ProjectDatabase::saveMetadata(const ProjectMetadata &meta, QString *errorOut)
{
    if (!isOpen()) return false;
    QSqlDatabase db = QSqlDatabase::database(m_connectionName);
    QSqlQuery q(db);
    q.prepare(QStringLiteral(
        "INSERT OR REPLACE INTO project_meta (id, name, width, height, frame_rate, created_at, updated_at) "
        "VALUES (:id, :name, :w, :h, :fps, :created, :updated)"
    ));
    q.bindValue(QStringLiteral(":id"), meta.id);
    q.bindValue(QStringLiteral(":name"), meta.name);
    q.bindValue(QStringLiteral(":w"), meta.width);
    q.bindValue(QStringLiteral(":h"), meta.height);
    q.bindValue(QStringLiteral(":fps"), meta.frameRate);
    q.bindValue(QStringLiteral(":created"), meta.createdAt.toString(Qt::ISODate));
    q.bindValue(QStringLiteral(":updated"), meta.updatedAt.toString(Qt::ISODate));

    if (!q.exec()) {
        if (errorOut) *errorOut = q.lastError().text();
        return false;
    }
    return true;
}

bool ProjectDatabase::loadMetadata(ProjectMetadata &metaOut, QString *errorOut)
{
    if (!isOpen()) return false;
    QSqlDatabase db = QSqlDatabase::database(m_connectionName);
    QSqlQuery q(db);
    if (!q.exec(QStringLiteral("SELECT id, name, width, height, frame_rate, created_at, updated_at FROM project_meta LIMIT 1"))) {
        if (errorOut) *errorOut = q.lastError().text();
        return false;
    }
    if (!q.next()) {
        if (errorOut) *errorOut = QStringLiteral("Project metadata row not found.");
        return false;
    }
    metaOut.id = q.value(0).toString();
    metaOut.name = q.value(1).toString();
    metaOut.width = q.value(2).toInt();
    metaOut.height = q.value(3).toInt();
    metaOut.frameRate = q.value(4).toDouble();
    metaOut.createdAt = QDateTime::fromString(q.value(5).toString(), Qt::ISODate);
    metaOut.updatedAt = QDateTime::fromString(q.value(6).toString(), Qt::ISODate);
    return true;
}

bool ProjectDatabase::saveMediaItems(const std::vector<MediaItem> &items, QString *errorOut)
{
    if (!isOpen()) return false;
    QSqlDatabase db = QSqlDatabase::database(m_connectionName);
    db.transaction();
    QSqlQuery q(db);
    if (!q.exec(QStringLiteral("DELETE FROM media_items"))) {
        db.rollback();
        if (errorOut) *errorOut = q.lastError().text();
        return false;
    }

    q.prepare(QStringLiteral(
        "INSERT INTO media_items (id, name, file_path, category, duration_ms, width, height, codec, thumbnail_path) "
        "VALUES (:id, :name, :path, :cat, :dur, :w, :h, :codec, :thumb)"
    ));

    for (const auto &item : items) {
        q.bindValue(QStringLiteral(":id"), item.id);
        q.bindValue(QStringLiteral(":name"), item.name);
        q.bindValue(QStringLiteral(":path"), item.filePath);
        q.bindValue(QStringLiteral(":cat"), item.category);
        q.bindValue(QStringLiteral(":dur"), static_cast<qint64>(item.durationMs));
        q.bindValue(QStringLiteral(":w"), item.width);
        q.bindValue(QStringLiteral(":h"), item.height);
        q.bindValue(QStringLiteral(":codec"), item.codec);
        q.bindValue(QStringLiteral(":thumb"), item.thumbnailPath);
        if (!q.exec()) {
            db.rollback();
            if (errorOut) *errorOut = q.lastError().text();
            return false;
        }
    }

    return db.commit();
}

std::vector<MediaItem> ProjectDatabase::loadMediaItems() const
{
    std::vector<MediaItem> result;
    if (!isOpen()) return result;
    QSqlDatabase db = QSqlDatabase::database(m_connectionName);
    QSqlQuery q(db);
    if (q.exec(QStringLiteral("SELECT id, name, file_path, category, duration_ms, width, height, codec, thumbnail_path FROM media_items"))) {
        while (q.next()) {
            MediaItem item;
            item.id = q.value(0).toString();
            item.name = q.value(1).toString();
            item.filePath = q.value(2).toString();
            item.category = q.value(3).toString();
            item.durationMs = q.value(4).toLongLong();
            item.width = q.value(5).toInt();
            item.height = q.value(6).toInt();
            item.codec = q.value(7).toString();
            item.thumbnailPath = q.value(8).toString();
            result.push_back(std::move(item));
        }
    }
    return result;
}

bool ProjectDatabase::saveTimelineTracks(const std::vector<TimelineTrack> &tracks, QString *errorOut)
{
    if (!isOpen()) return false;
    QSqlDatabase db = QSqlDatabase::database(m_connectionName);
    db.transaction();
    QSqlQuery q(db);
    if (!q.exec(QStringLiteral("DELETE FROM timeline_tracks"))) {
        db.rollback();
        if (errorOut) *errorOut = q.lastError().text();
        return false;
    }

    q.prepare(QStringLiteral(
        "INSERT INTO timeline_tracks (track_index, id, name, type, muted, locked, hidden) "
        "VALUES (:idx, :id, :name, :type, :muted, :locked, :hidden)"
    ));

    for (const auto &t : tracks) {
        q.bindValue(QStringLiteral(":idx"), t.index);
        q.bindValue(QStringLiteral(":id"), t.id);
        q.bindValue(QStringLiteral(":name"), t.name);
        q.bindValue(QStringLiteral(":type"), t.type);
        q.bindValue(QStringLiteral(":muted"), t.muted ? 1 : 0);
        q.bindValue(QStringLiteral(":locked"), t.locked ? 1 : 0);
        q.bindValue(QStringLiteral(":hidden"), t.hidden ? 1 : 0);
        if (!q.exec()) {
            db.rollback();
            if (errorOut) *errorOut = q.lastError().text();
            return false;
        }
    }
    return db.commit();
}

std::vector<TimelineTrack> ProjectDatabase::loadTimelineTracks() const
{
    std::vector<TimelineTrack> result;
    if (!isOpen()) return result;
    QSqlDatabase db = QSqlDatabase::database(m_connectionName);
    QSqlQuery q(db);
    if (q.exec(QStringLiteral("SELECT track_index, id, name, type, muted, locked, hidden FROM timeline_tracks ORDER BY track_index ASC"))) {
        while (q.next()) {
            TimelineTrack t;
            t.index = q.value(0).toInt();
            t.id = q.value(1).toString();
            t.name = q.value(2).toString();
            t.type = q.value(3).toString();
            t.muted = q.value(4).toInt() != 0;
            t.locked = q.value(5).toInt() != 0;
            t.hidden = q.value(6).toInt() != 0;
            result.push_back(std::move(t));
        }
    }
    return result;
}

bool ProjectDatabase::saveTimelineClips(const std::vector<TimelineClip> &clips, QString *errorOut)
{
    if (!isOpen()) return false;
    QSqlDatabase db = QSqlDatabase::database(m_connectionName);
    db.transaction();
    QSqlQuery q(db);
    if (!q.exec(QStringLiteral("DELETE FROM timeline_clips"))) {
        db.rollback();
        if (errorOut) *errorOut = q.lastError().text();
        return false;
    }

    q.prepare(QStringLiteral(
        "INSERT INTO timeline_clips (id, media_id, group_id, name, track_index, track_type, start_ms, in_point_ms, duration_ms, "
        "effect_id, pos_x, pos_y, scale, rotation, opacity, volume, text_content, transition_json, keyframes_json) "
        "VALUES (:id, :mid, :gid, :name, :tidx, :ttype, :start, :inpt, :dur, :eff, :px, :py, :sc, :rot, :op, :vol, :txt, :tr, :kf)"
    ));

    for (const auto &clip : clips) {
        QJsonObject trObj;
        if (!clip.transitionIn.transitionId.isEmpty()) {
            trObj[QStringLiteral("transitionId")] = clip.transitionIn.transitionId;
            trObj[QStringLiteral("durationMs")] = clip.transitionIn.durationMs;
            trObj[QStringLiteral("direction")] = clip.transitionIn.direction;
            trObj[QStringLiteral("intensity")] = clip.transitionIn.intensity;
            trObj[QStringLiteral("easing")] = clip.transitionIn.easing;
        }
        const QString trJson = trObj.isEmpty()
            ? QString()
            : QString::fromUtf8(QJsonDocument(trObj).toJson(QJsonDocument::Compact));

        QJsonArray kfArr;
        for (const auto &k : clip.keyframes) {
            QJsonObject kObj;
            kObj[QStringLiteral("timeOffsetMs")] = static_cast<qint64>(k.timeOffsetMs);
            kObj[QStringLiteral("posX")] = k.posX;
            kObj[QStringLiteral("posY")] = k.posY;
            kObj[QStringLiteral("scale")] = k.scale;
            kObj[QStringLiteral("rotation")] = k.rotation;
            kObj[QStringLiteral("opacity")] = k.opacity;
            kObj[QStringLiteral("volume")] = k.volume;
            kfArr.append(kObj);
        }
        const QString kfJson = kfArr.isEmpty()
            ? QString()
            : QString::fromUtf8(QJsonDocument(kfArr).toJson(QJsonDocument::Compact));

        q.bindValue(QStringLiteral(":id"), clip.id);
        q.bindValue(QStringLiteral(":mid"), clip.mediaId);
        q.bindValue(QStringLiteral(":gid"), clip.groupId);
        q.bindValue(QStringLiteral(":name"), clip.name);
        q.bindValue(QStringLiteral(":tidx"), clip.trackIndex);
        q.bindValue(QStringLiteral(":ttype"), clip.trackType);
        q.bindValue(QStringLiteral(":start"), static_cast<qint64>(clip.startMs));
        q.bindValue(QStringLiteral(":inpt"), static_cast<qint64>(clip.inPointMs));
        q.bindValue(QStringLiteral(":dur"), static_cast<qint64>(clip.durationMs));
        q.bindValue(QStringLiteral(":eff"), clip.effectId);
        q.bindValue(QStringLiteral(":px"), clip.video.posX);
        q.bindValue(QStringLiteral(":py"), clip.video.posY);
        q.bindValue(QStringLiteral(":sc"), clip.video.scale);
        q.bindValue(QStringLiteral(":rot"), clip.video.rotation);
        q.bindValue(QStringLiteral(":op"), clip.video.opacity);
        q.bindValue(QStringLiteral(":vol"), clip.audio.volume);
        q.bindValue(QStringLiteral(":txt"), clip.text.content.isEmpty() ? clip.textContent : clip.text.content);
        q.bindValue(QStringLiteral(":tr"), trJson);
        q.bindValue(QStringLiteral(":kf"), kfJson);
        if (!q.exec()) {
            db.rollback();
            if (errorOut) *errorOut = q.lastError().text();
            return false;
        }
    }

    return db.commit();
}

std::vector<TimelineClip> ProjectDatabase::loadTimelineClips() const
{
    std::vector<TimelineClip> result;
    if (!isOpen()) return result;
    QSqlDatabase db = QSqlDatabase::database(m_connectionName);
    QSqlQuery q(db);
    if (q.exec(QStringLiteral(
        "SELECT id, media_id, group_id, name, track_index, track_type, start_ms, in_point_ms, duration_ms, "
        "effect_id, pos_x, pos_y, scale, rotation, opacity, volume, text_content, transition_json, keyframes_json "
        "FROM timeline_clips"
    ))) {
        while (q.next()) {
            TimelineClip clip;
            clip.id = q.value(0).toString();
            clip.mediaId = q.value(1).toString();
            clip.groupId = q.value(2).toString();
            clip.name = q.value(3).toString();
            clip.trackIndex = q.value(4).toInt();
            clip.trackType = q.value(5).toString();
            clip.startMs = q.value(6).toLongLong();
            clip.inPointMs = q.value(7).toLongLong();
            clip.durationMs = q.value(8).toLongLong();
            clip.effectId = q.value(9).toString().isEmpty() ? QStringLiteral("none") : q.value(9).toString();
            clip.posX = q.value(10).toDouble();
            clip.posY = q.value(11).toDouble();
            clip.scale = q.value(12).toDouble();
            clip.rotation = q.value(13).toDouble();
            clip.opacity = q.value(14).toDouble();
            clip.volume = q.value(15).toDouble();
            clip.textContent = q.value(16).toString();

            clip.video.posX = clip.posX;
            clip.video.posY = clip.posY;
            clip.video.scale = clip.scale;
            clip.video.rotation = clip.rotation;
            clip.video.opacity = clip.opacity;
            clip.audio.volume = clip.volume;
            clip.text.content = clip.textContent;

            const QString trJson = q.value(17).toString();
            if (!trJson.isEmpty()) {
                const QJsonDocument doc = QJsonDocument::fromJson(trJson.toUtf8());
                if (doc.isObject()) {
                    const QJsonObject obj = doc.object();
                    clip.transitionIn.transitionId = obj.value(QStringLiteral("transitionId")).toString();
                    clip.transitionIn.durationMs = obj.value(QStringLiteral("durationMs")).toInt(800);
                    clip.transitionIn.direction = obj.value(QStringLiteral("direction")).toString(QStringLiteral("left"));
                    clip.transitionIn.intensity = obj.value(QStringLiteral("intensity")).toDouble(100.0);
                    clip.transitionIn.easing = obj.value(QStringLiteral("easing")).toString(QStringLiteral("easeInOut"));
                }
            }

            const QString kfJson = q.value(18).toString();
            if (!kfJson.isEmpty()) {
                const QJsonDocument doc = QJsonDocument::fromJson(kfJson.toUtf8());
                if (doc.isArray()) {
                    for (const QJsonValue &val : doc.array()) {
                        if (!val.isObject()) continue;
                        const QJsonObject obj = val.toObject();
                        ClipKeyframe kf;
                        kf.timeOffsetMs = obj.value(QStringLiteral("timeOffsetMs")).toVariant().toLongLong();
                        kf.posX = obj.value(QStringLiteral("posX")).toDouble(0.0);
                        kf.posY = obj.value(QStringLiteral("posY")).toDouble(0.0);
                        kf.scale = obj.value(QStringLiteral("scale")).toDouble(100.0);
                        kf.rotation = obj.value(QStringLiteral("rotation")).toDouble(0.0);
                        kf.opacity = obj.value(QStringLiteral("opacity")).toDouble(100.0);
                        kf.volume = obj.value(QStringLiteral("volume")).toDouble(100.0);
                        clip.keyframes.push_back(kf);
                    }
                }
            }

            result.push_back(std::move(clip));
        }
    }
    return result;
}

QSqlDatabase ProjectDatabase::openRecentRegistryDb()
{
    const QString connName = QStringLiteral("mova_recent_registry");
    if (QSqlDatabase::contains(connName)) {
        return QSqlDatabase::database(connName);
    }

    const QString dataDir = QStandardPaths::writableLocation(QStandardPaths::AppDataLocation);
    QDir().mkpath(dataDir);
    const QString dbPath = QDir(dataDir).filePath(QStringLiteral("mova_registry.sqlite"));

    QSqlDatabase db = QSqlDatabase::addDatabase(QStringLiteral("QSQLITE"), connName);
    db.setDatabaseName(dbPath);
    if (db.open()) {
        QSqlQuery q(db);
        q.exec(QStringLiteral(
            "CREATE TABLE IF NOT EXISTS recent_projects ("
            "  file_path TEXT PRIMARY KEY,"
            "  id TEXT NOT NULL,"
            "  name TEXT NOT NULL,"
            "  width INTEGER NOT NULL,"
            "  height INTEGER NOT NULL,"
            "  frame_rate REAL NOT NULL,"
            "  updated_at TEXT NOT NULL"
            ");"
        ));
    }
    return db;
}

bool ProjectDatabase::registerRecentProject(const ProjectMetadata &meta)
{
    QSqlDatabase db = openRecentRegistryDb();
    if (!db.isOpen()) return false;

    QSqlQuery q(db);
    q.prepare(QStringLiteral(
        "INSERT OR REPLACE INTO recent_projects (file_path, id, name, width, height, frame_rate, updated_at) "
        "VALUES (:path, :id, :name, :w, :h, :fps, :updated)"
    ));
    q.bindValue(QStringLiteral(":path"), meta.filePath);
    q.bindValue(QStringLiteral(":id"), meta.id);
    q.bindValue(QStringLiteral(":name"), meta.name);
    q.bindValue(QStringLiteral(":w"), meta.width);
    q.bindValue(QStringLiteral(":h"), meta.height);
    q.bindValue(QStringLiteral(":fps"), meta.frameRate);
    q.bindValue(QStringLiteral(":updated"), meta.updatedAt.toString(Qt::ISODate));
    return q.exec();
}

std::vector<ProjectMetadata> ProjectDatabase::loadRecentProjects(int limit)
{
    std::vector<ProjectMetadata> list;
    QSqlDatabase db = openRecentRegistryDb();
    if (!db.isOpen()) return list;

    QSqlQuery q(db);
    q.prepare(QStringLiteral(
        "SELECT id, name, file_path, width, height, frame_rate, updated_at "
        "FROM recent_projects ORDER BY updated_at DESC LIMIT :limit"
    ));
    q.bindValue(QStringLiteral(":limit"), limit);
    if (q.exec()) {
        while (q.next()) {
            ProjectMetadata meta;
            meta.id = q.value(0).toString();
            meta.name = q.value(1).toString();
            meta.filePath = q.value(2).toString();
            meta.width = q.value(3).toInt();
            meta.height = q.value(4).toInt();
            meta.frameRate = q.value(5).toDouble();
            meta.updatedAt = QDateTime::fromString(q.value(6).toString(), Qt::ISODate);
            list.push_back(std::move(meta));
        }
    }
    return list;
}

} // namespace mova
