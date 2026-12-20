#include "TimelineModel.h"
#include "../core/UndoManager.h"

#include <QUuid>
#include <algorithm>
#include <cmath>

namespace mova {

TimelineModel::TimelineModel(UndoManager *undoManager, QObject *parent)
    : QAbstractListModel(parent)
    , m_undo(undoManager)
{
    resetToDefaultTracks();
}

int TimelineModel::rowCount(const QModelIndex &parent) const
{
    if (parent.isValid()) return 0;
    return static_cast<int>(m_clips.size());
}

QVariant TimelineModel::data(const QModelIndex &index, int role) const
{
    if (!index.isValid() || index.row() < 0 || index.row() >= static_cast<int>(m_clips.size())) {
        return {};
    }
    const TimelineClip &c = m_clips[static_cast<size_t>(index.row())];
    switch (role) {
    case IdRole: return c.id;
    case MediaIdRole: return c.mediaId;
    case GroupIdRole: return c.groupId;
    case NameRole: return c.name;
    case TrackIndexRole: return c.trackIndex;
    case TrackTypeRole: return c.trackType;
    case StartMsRole: return static_cast<qint64>(c.startMs);
    case InPointMsRole: return static_cast<qint64>(c.inPointMs);
    case DurationMsRole: return static_cast<qint64>(c.durationMs);
    case PosXRole: return c.video.posX;
    case PosYRole: return c.video.posY;
    case ScaleRole: return c.video.scale;
    case RotationRole: return c.video.rotation;
    case OpacityRole: return c.video.opacity;
    case VolumeRole: return c.audio.volume;
    case TextContentRole: return c.text.content;
    case TransitionIdRole: return c.transitionIn.transitionId;
    case TransitionDurationRole: return c.transitionIn.durationMs;
    case EffectIdRole: return c.effectId;
    default: return {};
    }
}

QHash<int, QByteArray> TimelineModel::roleNames() const
{
    return {
        {IdRole, "clipId"},
        {MediaIdRole, "mediaId"},
        {GroupIdRole, "groupId"},
        {NameRole, "name"},
        {TrackIndexRole, "trackIndex"},
        {TrackTypeRole, "trackType"},
        {StartMsRole, "startMs"},
        {InPointMsRole, "inPointMs"},
        {DurationMsRole, "durationMs"},
        {PosXRole, "posX"},
        {PosYRole, "posY"},
        {ScaleRole, "scale"},
        {RotationRole, "rotation"},
        {OpacityRole, "opacity"},
        {VolumeRole, "volume"},
        {TextContentRole, "textContent"},
        {TransitionIdRole, "transitionId"},
        {TransitionDurationRole, "transitionDuration"},
        {EffectIdRole, "effectId"}
    };
}

qint64 TimelineModel::totalDurationMs() const
{
    qint64 maxEnd = 30000;
    for (const auto &c : m_clips) {
        maxEnd = std::max<qint64>(maxEnd, c.startMs + c.durationMs);
    }
    return maxEnd;
}

QVariantMap TimelineModel::selectedClip() const
{
    const int idx = findClipIndex(m_selectedClipId);
    if (idx < 0) return {};
    const auto &c = m_clips[static_cast<size_t>(idx)];
    return {
        {QStringLiteral("id"), c.id},
        {QStringLiteral("mediaId"), c.mediaId},
        {QStringLiteral("name"), c.name},
        {QStringLiteral("trackIndex"), c.trackIndex},
        {QStringLiteral("trackType"), c.trackType},
        {QStringLiteral("startMs"), static_cast<qint64>(c.startMs)},
        {QStringLiteral("durationMs"), static_cast<qint64>(c.durationMs)},
        {QStringLiteral("posX"), c.video.posX},
        {QStringLiteral("posY"), c.video.posY},
        {QStringLiteral("scale"), c.video.scale},
        {QStringLiteral("rotation"), c.video.rotation},
        {QStringLiteral("opacity"), c.video.opacity},
        {QStringLiteral("volume"), c.audio.volume},
        {QStringLiteral("textContent"), c.text.content},
        {QStringLiteral("transitionId"), c.transitionIn.transitionId},
        {QStringLiteral("transitionDuration"), c.transitionIn.durationMs},
        {QStringLiteral("effectId"), c.effectId}
    };
}

QVariantList TimelineModel::tracksVariant() const
{
    QVariantList list;
    for (const auto &t : m_tracks) {
        list.append(QVariantMap{
            {QStringLiteral("index"), t.index},
            {QStringLiteral("id"), t.id},
            {QStringLiteral("name"), t.name},
            {QStringLiteral("type"), t.type},
            {QStringLiteral("muted"), t.muted},
            {QStringLiteral("locked"), t.locked},
            {QStringLiteral("hidden"), t.hidden}
        });
    }
    return list;
}

void TimelineModel::setZoom(double z)
{
    const double clamped = std::clamp(z, 0.25, 4.0);
    if (qFuzzyCompare(m_zoom, clamped)) return;
    m_zoom = clamped;
    emit zoomChanged();
}

void TimelineModel::setPlayheadMs(qint64 ms)
{
    const qint64 clamped = std::max<qint64>(0, ms);
    if (m_playheadMs == clamped) return;
    m_playheadMs = clamped;
    emit playheadChanged();
}

void TimelineModel::setSnapEnabled(bool enabled)
{
    if (m_snapEnabled == enabled) return;
    m_snapEnabled = enabled;
    emit snapChanged();
}

void TimelineModel::setActiveTool(const QString &tool)
{
    static const QStringList kValidTools = {
        QStringLiteral("select"), QStringLiteral("blade"), QStringLiteral("trim"),
        QStringLiteral("split"), QStringLiteral("move"), QStringLiteral("hand"), QStringLiteral("zoom")
    };
    const QString normalized = kValidTools.contains(tool) ? tool : QStringLiteral("select");
    if (m_activeTool == normalized) return;
    m_activeTool = normalized;
    emit activeToolChanged();
}

void TimelineModel::selectClip(const QString &clipId)
{
    const QStringList nextIds = clipId.isEmpty() ? QStringList{} : QStringList{clipId};
    if (m_selectedClipId == clipId && m_selectedClipIds == nextIds) return;
    m_selectedClipId = clipId;
    m_selectedClipIds = nextIds;
    emit selectionChanged();
}

void TimelineModel::toggleSelectClip(const QString &clipId, bool multiSelect)
{
    if (clipId.isEmpty()) {
        selectClip(QString());
        return;
    }
    if (!multiSelect) {
        selectClip(clipId);
        return;
    }
    if (m_selectedClipIds.contains(clipId)) {
        m_selectedClipIds.removeAll(clipId);
        m_selectedClipId = m_selectedClipIds.isEmpty() ? QString() : m_selectedClipIds.last();
    } else {
        m_selectedClipIds.append(clipId);
        m_selectedClipId = clipId;
    }
    emit selectionChanged();
}

qint64 TimelineModel::snapTimeMs(qint64 candidateMs, const QString &ignoreClipId) const
{
    if (!m_snapEnabled) return candidateMs;
    constexpr qint64 kThresholdMs = 250;
    if (std::abs(candidateMs - m_playheadMs) <= kThresholdMs) return m_playheadMs;
    for (const auto &c : m_clips) {
        if (c.id == ignoreClipId) continue;
        if (std::abs(candidateMs - c.startMs) <= kThresholdMs) return c.startMs;
        if (std::abs(candidateMs - (c.startMs + c.durationMs)) <= kThresholdMs) return c.startMs + c.durationMs;
    }
    return candidateMs;
}

QString TimelineModel::addClipFromMedia(const QString &mediaId, const QString &name, const QString &category, qint64 durationMs)
{
    TimelineClip clip;
    clip.id = QUuid::createUuid().toString(QUuid::WithoutBraces);
    clip.mediaId = mediaId;
    clip.name = name;
    clip.trackType = (category == QStringLiteral("audio")) ? QStringLiteral("audio") : QStringLiteral("video");
    clip.trackIndex = (clip.trackType == QStringLiteral("audio")) ? 3 : 2;
    clip.durationMs = durationMs > 0 ? durationMs : 5000;

    qint64 nextStart = 0;
    for (const auto &existing : m_clips) {
        if (existing.trackIndex == clip.trackIndex) {
            nextStart = std::max<qint64>(nextStart, existing.startMs + existing.durationMs);
        }
    }
    clip.startMs = nextStart;

    const auto prevClips = m_clips;
    beginInsertRows(QModelIndex(), static_cast<int>(m_clips.size()), static_cast<int>(m_clips.size()));
    m_clips.push_back(clip);
    endInsertRows();
    const auto nextClips = m_clips;
    if (m_undo) {
        m_undo->push({
            QStringLiteral("Add Clip"),
            [this, prevClips]() { loadClips(prevClips); },
            [this, nextClips]() { loadClips(nextClips); }
        });
    }
    selectClip(clip.id);
    emit timelineChanged();
    return clip.id;
}

QString TimelineModel::addTextClip(const QString &textContent)
{
    TimelineClip clip;
    clip.id = QUuid::createUuid().toString(QUuid::WithoutBraces);
    clip.name = textContent.left(24);
    clip.trackType = QStringLiteral("text");
    clip.trackIndex = 0;
    clip.startMs = m_playheadMs;
    clip.durationMs = 5000;
    clip.textContent = textContent;
    clip.text.content = textContent;

    const auto prevClips = m_clips;
    beginInsertRows(QModelIndex(), static_cast<int>(m_clips.size()), static_cast<int>(m_clips.size()));
    m_clips.push_back(clip);
    endInsertRows();
    const auto nextClips = m_clips;
    if (m_undo) {
        m_undo->push({
            QStringLiteral("Add Text Clip"),
            [this, prevClips]() { loadClips(prevClips); },
            [this, nextClips]() { loadClips(nextClips); }
        });
    }
    selectClip(clip.id);
    emit timelineChanged();
    return clip.id;
}

void TimelineModel::moveClip(const QString &clipId, qint64 newStartMs)
{
    const int idx = findClipIndex(clipId);
    if (idx < 0 || isTrackLocked(m_clips[static_cast<size_t>(idx)].trackIndex)) return;

    const qint64 snapped = std::max<qint64>(0, snapTimeMs(newStartMs, clipId));
    const qint64 oldStart = m_clips[static_cast<size_t>(idx)].startMs;
    if (oldStart == snapped) return;

    m_clips[static_cast<size_t>(idx)].startMs = snapped;
    const QModelIndex mi = index(idx);
    emit dataChanged(mi, mi, {StartMsRole});
    if (m_selectedClipId == clipId) emit selectionChanged();
    emit timelineChanged();
}

void TimelineModel::moveSelectedClips(qint64 deltaMs)
{
    if (deltaMs == 0 || m_selectedClipIds.isEmpty()) return;
    bool movedAny = false;
    for (size_t i = 0; i < m_clips.size(); ++i) {
        auto &c = m_clips[i];
        if (!m_selectedClipIds.contains(c.id) || isTrackLocked(c.trackIndex)) continue;
        const qint64 nextStart = std::max<qint64>(0, c.startMs + deltaMs);
        if (nextStart != c.startMs) {
            c.startMs = nextStart;
            const QModelIndex mi = index(static_cast<int>(i));
            emit dataChanged(mi, mi, {StartMsRole});
            movedAny = true;
        }
    }
    if (movedAny) {
        emit selectionChanged();
        emit timelineChanged();
    }
}

bool TimelineModel::splitSelectedClipAtPlayhead()
{
    return splitClipAtTime(m_selectedClipId, m_playheadMs);
}

bool TimelineModel::splitClipAtTime(const QString &clipId, qint64 cutTimeMs)
{
    const int idx = findClipIndex(clipId);
    if (idx < 0) return false;

    auto &left = m_clips[static_cast<size_t>(idx)];
    if (isTrackLocked(left.trackIndex)) return false;
    if (cutTimeMs <= left.startMs + 100 || cutTimeMs >= left.startMs + left.durationMs - 100) {
        return false;
    }

    const auto prevClips = m_clips;
    const qint64 leftDur = cutTimeMs - left.startMs;
    const qint64 rightDur = left.durationMs - leftDur;

    TimelineClip right = left;
    right.id = QUuid::createUuid().toString(QUuid::WithoutBraces);
    right.startMs = cutTimeMs;
    right.inPointMs = left.inPointMs + leftDur;
    right.durationMs = rightDur;

    left.durationMs = leftDur;

    beginResetModel();
    m_clips.insert(m_clips.begin() + idx + 1, right);
    endResetModel();
    const auto nextClips = m_clips;
    if (m_undo) {
        m_undo->push({
            QStringLiteral("Split Clip"),
            [this, prevClips]() { loadClips(prevClips); },
            [this, nextClips]() { loadClips(nextClips); }
        });
    }
    selectClip(right.id);
    emit timelineChanged();
    return true;
}

void TimelineModel::trimClip(const QString &clipId, qint64 newStartMs, qint64 newDurationMs)
{
    const int idx = findClipIndex(clipId);
    if (idx < 0) return;
    auto &c = m_clips[static_cast<size_t>(idx)];
    const qint64 deltaStart = newStartMs - c.startMs;
    c.startMs = std::max<qint64>(0, newStartMs);
    c.inPointMs = std::max<qint64>(0, c.inPointMs + deltaStart);
    c.durationMs = std::max<qint64>(250, newDurationMs);
    const QModelIndex mi = index(idx);
    emit dataChanged(mi, mi, {StartMsRole, InPointMsRole, DurationMsRole});
    if (m_selectedClipId == clipId) emit selectionChanged();
    emit timelineChanged();
}

void TimelineModel::rippleDeleteSelectedClip()
{
    const int idx = findClipIndex(m_selectedClipId);
    if (idx < 0) return;

    const auto prevClips = m_clips;
    const int track = m_clips[static_cast<size_t>(idx)].trackIndex;
    const qint64 removedStart = m_clips[static_cast<size_t>(idx)].startMs;
    const qint64 removedDur = m_clips[static_cast<size_t>(idx)].durationMs;

    beginResetModel();
    m_clips.erase(m_clips.begin() + idx);
    for (auto &c : m_clips) {
        if (c.trackIndex == track && c.startMs > removedStart) {
            c.startMs = std::max<qint64>(0, c.startMs - removedDur);
        }
    }
    endResetModel();
    const auto nextClips = m_clips;
    if (m_undo) {
        m_undo->push({
            QStringLiteral("Ripple Delete"),
            [this, prevClips]() { loadClips(prevClips); },
            [this, nextClips]() { loadClips(nextClips); }
        });
    }
    selectClip(QString());
    emit timelineChanged();
}

QString TimelineModel::duplicateSelectedClip()
{
    const int idx = findClipIndex(m_selectedClipId);
    if (idx < 0) return {};

    const auto prevClips = m_clips;
    TimelineClip copy = m_clips[static_cast<size_t>(idx)];
    copy.id = QUuid::createUuid().toString(QUuid::WithoutBraces);
    copy.startMs = copy.startMs + copy.durationMs;

    beginInsertRows(QModelIndex(), static_cast<int>(m_clips.size()), static_cast<int>(m_clips.size()));
    m_clips.push_back(copy);
    endInsertRows();
    const auto nextClips = m_clips;
    if (m_undo) {
        m_undo->push({
            QStringLiteral("Duplicate Clip"),
            [this, prevClips]() { loadClips(prevClips); },
            [this, nextClips]() { loadClips(nextClips); }
        });
    }
    selectClip(copy.id);
    emit timelineChanged();
    return copy.id;
}

void TimelineModel::deleteSelectedClips()
{
    if (m_selectedClipIds.isEmpty()) return;
    const auto prevClips = m_clips;
    beginResetModel();
    m_clips.erase(
        std::remove_if(m_clips.begin(), m_clips.end(), [this](const TimelineClip &c) {
            return m_selectedClipIds.contains(c.id) && !isTrackLocked(c.trackIndex);
        }),
        m_clips.end()
    );
    endResetModel();
    const auto nextClips = m_clips;
    if (m_undo) {
        m_undo->push({
            QStringLiteral("Delete Clips"),
            [this, prevClips]() { loadClips(prevClips); },
            [this, nextClips]() { loadClips(nextClips); }
        });
    }
    selectClip(QString());
    emit timelineChanged();
}

void TimelineModel::groupSelectedClips()
{
    if (m_selectedClipIds.size() < 2) return;
    const QString gid = QStringLiteral("grp_") + QUuid::createUuid().toString(QUuid::WithoutBraces).left(8);
    for (size_t i = 0; i < m_clips.size(); ++i) {
        if (m_selectedClipIds.contains(m_clips[i].id)) {
            m_clips[i].groupId = gid;
            const QModelIndex mi = index(static_cast<int>(i));
            emit dataChanged(mi, mi, {GroupIdRole});
        }
    }
    emit selectionChanged();
    emit timelineChanged();
}

void TimelineModel::packTrackClips(int trackIndex)
{
    if (isTrackLocked(trackIndex)) return;
    std::vector<size_t> indices;
    for (size_t i = 0; i < m_clips.size(); ++i) {
        if (m_clips[i].trackIndex == trackIndex) indices.push_back(i);
    }
    if (indices.empty()) return;

    std::sort(indices.begin(), indices.end(), [this](size_t a, size_t b) {
        return m_clips[a].startMs < m_clips[b].startMs;
    });

    const auto prevClips = m_clips;
    qint64 cursor = 0;
    for (size_t idx : indices) {
        m_clips[idx].startMs = cursor;
        cursor += m_clips[idx].durationMs;
        const QModelIndex mi = index(static_cast<int>(idx));
        emit dataChanged(mi, mi, {StartMsRole});
    }
    const auto nextClips = m_clips;
    if (m_undo) {
        m_undo->push({
            QStringLiteral("Pack Track"),
            [this, prevClips]() { loadClips(prevClips); },
            [this, nextClips]() { loadClips(nextClips); }
        });
    }
    emit selectionChanged();
    emit timelineChanged();
}

void TimelineModel::attachTransitionToSelected(const QString &transitionId, int durationMs, const QString &direction, double intensity, const QString &easing)
{
    const int idx = findClipIndex(m_selectedClipId);
    if (idx < 0) return;
    auto &c = m_clips[static_cast<size_t>(idx)];
    c.transitionIn.transitionId = transitionId;
    c.transitionIn.durationMs = std::clamp(durationMs, 150, 5000);
    c.transitionIn.direction = direction;
    c.transitionIn.intensity = std::clamp(intensity, 0.0, 100.0);
    c.transitionIn.easing = easing;
    const QModelIndex mi = index(idx);
    emit dataChanged(mi, mi, {TransitionIdRole, TransitionDurationRole});
    emit selectionChanged();
    emit timelineChanged();
}

void TimelineModel::addKeyframeAtPlayhead()
{
    const int idx = findClipIndex(m_selectedClipId);
    if (idx < 0) return;
    auto &c = m_clips[static_cast<size_t>(idx)];
    const qint64 rel = std::clamp<qint64>(m_playheadMs - c.startMs, 0, c.durationMs);
    c.keyframes.push_back({rel, c.video.posX, c.video.posY, c.video.scale, c.video.rotation, c.video.opacity, c.audio.volume});
    emit timelineChanged();
}

void TimelineModel::addTrack(const QString &type)
{
    const int nextIndex = static_cast<int>(m_tracks.size());
    const QString prefix = type == QStringLiteral("audio") ? QStringLiteral("A") : (type == QStringLiteral("text") ? QStringLiteral("T") : QStringLiteral("V"));
    m_tracks.push_back({
        nextIndex,
        QUuid::createUuid().toString(QUuid::WithoutBraces),
        QStringLiteral("%1%2 %3").arg(prefix).arg(nextIndex + 1).arg(type),
        type,
        false,
        false,
        false
    });
    emit tracksChanged();
}

void TimelineModel::removeTrack(int trackIndex)
{
    if (m_tracks.size() <= 1 || trackIndex < 0 || trackIndex >= static_cast<int>(m_tracks.size())) return;
    beginResetModel();
    m_clips.erase(std::remove_if(m_clips.begin(), m_clips.end(),
        [trackIndex](const TimelineClip &c) { return c.trackIndex == trackIndex; }), m_clips.end());
    m_tracks.erase(m_tracks.begin() + trackIndex);
    for (size_t i = 0; i < m_tracks.size(); ++i) m_tracks[i].index = static_cast<int>(i);
    for (auto &c : m_clips) {
        if (c.trackIndex > trackIndex) c.trackIndex -= 1;
    }
    endResetModel();
    emit tracksChanged();
    emit timelineChanged();
}

void TimelineModel::renameTrack(int trackIndex, const QString &newName)
{
    if (trackIndex < 0 || trackIndex >= static_cast<int>(m_tracks.size()) || newName.trimmed().isEmpty()) return;
    m_tracks[static_cast<size_t>(trackIndex)].name = newName.trimmed();
    emit tracksChanged();
}

void TimelineModel::toggleTrackMute(int trackIndex)
{
    if (trackIndex < 0 || trackIndex >= static_cast<int>(m_tracks.size())) return;
    m_tracks[static_cast<size_t>(trackIndex)].muted = !m_tracks[static_cast<size_t>(trackIndex)].muted;
    emit tracksChanged();
}

void TimelineModel::toggleTrackLock(int trackIndex)
{
    if (trackIndex < 0 || trackIndex >= static_cast<int>(m_tracks.size())) return;
    m_tracks[static_cast<size_t>(trackIndex)].locked = !m_tracks[static_cast<size_t>(trackIndex)].locked;
    emit tracksChanged();
}

void TimelineModel::toggleTrackHidden(int trackIndex)
{
    if (trackIndex < 0 || trackIndex >= static_cast<int>(m_tracks.size())) return;
    m_tracks[static_cast<size_t>(trackIndex)].hidden = !m_tracks[static_cast<size_t>(trackIndex)].hidden;
    emit tracksChanged();
}

void TimelineModel::updateSelectedClipTransform(double posX, double posY, double scale, double rotation, double opacity)
{
    const int idx = findClipIndex(m_selectedClipId);
    if (idx < 0) return;

    auto &c = m_clips[static_cast<size_t>(idx)];
    // Strictly update VideoTransform only — never touches TextOverlayModel font size
    c.video.posX = posX;
    c.video.posY = posY;
    c.video.scale = std::clamp(scale, 5.0, 400.0);
    c.video.rotation = rotation;
    c.video.opacity = std::clamp(opacity, 0.0, 100.0);
    c.posX = c.video.posX;
    c.posY = c.video.posY;
    c.scale = c.video.scale;
    c.rotation = c.video.rotation;
    c.opacity = c.video.opacity;

    const QModelIndex mi = index(idx);
    emit dataChanged(mi, mi, {PosXRole, PosYRole, ScaleRole, RotationRole, OpacityRole});
    emit selectionChanged();
    emit timelineChanged();
}

void TimelineModel::resetSelectedClipTransform()
{
    updateSelectedClipTransform(0.0, 0.0, 100.0, 0.0, 100.0);
}

void TimelineModel::attachEffectToSelected(const QString &effectId)
{
    const int idx = findClipIndex(m_selectedClipId);
    if (idx < 0) return;
    auto &c = m_clips[static_cast<size_t>(idx)];
    if (isTrackLocked(c.trackIndex)) return;

    const auto prevClips = m_clips;
    c.effectId = effectId.trimmed().isEmpty() ? QStringLiteral("none") : effectId.trimmed();
    const auto nextClips = m_clips;

    if (m_undo) {
        m_undo->push({
            QStringLiteral("Apply Effect"),
            [this, prevClips]() { loadClips(prevClips); },
            [this, nextClips]() { loadClips(nextClips); }
        });
    }
    const QModelIndex mi = index(idx, 0);
    emit dataChanged(mi, mi, {EffectIdRole});
    emit selectionChanged();
    emit timelineChanged();
}

void TimelineModel::setSelectedClipVolume(double volume)
{
    const int idx = findClipIndex(m_selectedClipId);
    if (idx < 0) return;
    auto &c = m_clips[static_cast<size_t>(idx)];
    if (isTrackLocked(c.trackIndex)) return;

    const double clamped = std::clamp(volume, 0.0, 200.0);
    c.audio.volume = clamped;
    c.volume = clamped;
    const QModelIndex mi = index(idx, 0);
    emit dataChanged(mi, mi, {VolumeRole});
    emit selectionChanged();
    emit timelineChanged();
}

void TimelineModel::removeSelectedClip()
{
    const int idx = findClipIndex(m_selectedClipId);
    if (idx < 0) return;

    const auto prevClips = m_clips;
    beginRemoveRows(QModelIndex(), idx, idx);
    m_clips.erase(m_clips.begin() + idx);
    endRemoveRows();
    const auto nextClips = m_clips;
    if (m_undo) {
        m_undo->push({
            QStringLiteral("Remove Clip"),
            [this, prevClips]() { loadClips(prevClips); },
            [this, nextClips]() { loadClips(nextClips); }
        });
    }
    selectClip(QString());
    emit timelineChanged();
}

void TimelineModel::loadClips(std::vector<TimelineClip> clips)
{
    beginResetModel();
    m_clips = std::move(clips);
    for (auto &c : m_clips) {
        c.video.posX = c.posX;
        c.video.posY = c.posY;
        c.video.scale = c.scale;
        c.video.rotation = c.rotation;
        c.video.opacity = c.opacity;
        c.audio.volume = c.volume;
        if (c.text.content.isEmpty() && !c.textContent.isEmpty()) {
            c.text.content = c.textContent;
        }
    }
    m_selectedClipId.clear();
    m_selectedClipIds.clear();
    endResetModel();
    emit selectionChanged();
    emit timelineChanged();
}

void TimelineModel::loadTracks(std::vector<TimelineTrack> tracks)
{
    if (tracks.empty()) return;
    m_tracks = std::move(tracks);
    for (size_t i = 0; i < m_tracks.size(); ++i) {
        m_tracks[i].index = static_cast<int>(i);
    }
    emit tracksChanged();
}

void TimelineModel::resetToDefaultTracks()
{
    beginResetModel();
    m_clips.clear();
    m_selectedClipId.clear();
    m_selectedClipIds.clear();
    m_playheadMs = 0;
    m_tracks = {
        {0, QStringLiteral("t1"), QStringLiteral("T1 Text"),  QStringLiteral("text"),  false, false, false},
        {1, QStringLiteral("v2"), QStringLiteral("V2 Video"), QStringLiteral("video"), false, false, false},
        {2, QStringLiteral("v1"), QStringLiteral("V1 Video"), QStringLiteral("video"), false, false, false},
        {3, QStringLiteral("a1"), QStringLiteral("A1 Audio"), QStringLiteral("audio"), false, false, false},
        {4, QStringLiteral("a2"), QStringLiteral("A2 Audio"), QStringLiteral("audio"), false, false, false}
    };
    endResetModel();
    emit tracksChanged();
    emit selectionChanged();
    emit playheadChanged();
    emit timelineChanged();
}

int TimelineModel::findClipIndex(const QString &clipId) const
{
    for (size_t i = 0; i < m_clips.size(); ++i) {
        if (m_clips[i].id == clipId) return static_cast<int>(i);
    }
    return -1;
}

bool TimelineModel::isTrackLocked(int trackIndex) const
{
    if (trackIndex < 0 || trackIndex >= static_cast<int>(m_tracks.size())) return false;
    return m_tracks[static_cast<size_t>(trackIndex)].locked;
}

} // namespace mova
