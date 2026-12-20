#pragma once

#include "TimelineTypes.h"

#include <QAbstractListModel>
#include <QStringList>
#include <QVariantList>
#include <QVariantMap>
#include <vector>

namespace mova {

class UndoManager;

class TimelineModel : public QAbstractListModel {
    Q_OBJECT
    Q_PROPERTY(double zoom READ zoom WRITE setZoom NOTIFY zoomChanged)
    Q_PROPERTY(qint64 playheadMs READ playheadMs WRITE setPlayheadMs NOTIFY playheadChanged)
    Q_PROPERTY(qint64 totalDurationMs READ totalDurationMs NOTIFY timelineChanged)
    Q_PROPERTY(bool snapEnabled READ snapEnabled WRITE setSnapEnabled NOTIFY snapChanged)
    Q_PROPERTY(QString activeTool READ activeTool WRITE setActiveTool NOTIFY activeToolChanged)
    Q_PROPERTY(QString selectedClipId READ selectedClipId WRITE selectClip NOTIFY selectionChanged)
    Q_PROPERTY(QStringList selectedClipIds READ selectedClipIds NOTIFY selectionChanged)
    Q_PROPERTY(QVariantMap selectedClip READ selectedClip NOTIFY selectionChanged)
    Q_PROPERTY(QVariantList tracks READ tracksVariant NOTIFY tracksChanged)

public:
    enum Roles {
        IdRole = Qt::UserRole + 1,
        MediaIdRole,
        GroupIdRole,
        NameRole,
        TrackIndexRole,
        TrackTypeRole,
        StartMsRole,
        InPointMsRole,
        DurationMsRole,
        PosXRole,
        PosYRole,
        ScaleRole,
        RotationRole,
        OpacityRole,
        VolumeRole,
        TextContentRole,
        TransitionIdRole,
        TransitionDurationRole,
        EffectIdRole
    };

    explicit TimelineModel(UndoManager *undoManager, QObject *parent = nullptr);

    int rowCount(const QModelIndex &parent = QModelIndex()) const override;
    QVariant data(const QModelIndex &index, int role = Qt::DisplayRole) const override;
    QHash<int, QByteArray> roleNames() const override;

    double zoom() const { return m_zoom; }
    qint64 playheadMs() const { return m_playheadMs; }
    qint64 totalDurationMs() const;
    bool snapEnabled() const { return m_snapEnabled; }
    QString activeTool() const { return m_activeTool; }
    QString selectedClipId() const { return m_selectedClipId; }
    QStringList selectedClipIds() const { return m_selectedClipIds; }
    QVariantMap selectedClip() const;
    QVariantList tracksVariant() const;

    void setZoom(double z);
    void setPlayheadMs(qint64 ms);
    void setSnapEnabled(bool enabled);
    void setActiveTool(const QString &tool);

    Q_INVOKABLE void selectClip(const QString &clipId);
    Q_INVOKABLE void toggleSelectClip(const QString &clipId, bool multiSelect);
    Q_INVOKABLE QString addClipFromMedia(const QString &mediaId, const QString &name, const QString &category, qint64 durationMs);
    Q_INVOKABLE QString addTextClip(const QString &textContent);
    Q_INVOKABLE void moveClip(const QString &clipId, qint64 newStartMs);
    Q_INVOKABLE void moveSelectedClips(qint64 deltaMs);
    Q_INVOKABLE bool splitSelectedClipAtPlayhead();
    Q_INVOKABLE bool splitClipAtTime(const QString &clipId, qint64 cutTimeMs);
    Q_INVOKABLE void trimClip(const QString &clipId, qint64 newStartMs, qint64 newDurationMs);
    Q_INVOKABLE void rippleDeleteSelectedClip();
    Q_INVOKABLE QString duplicateSelectedClip();
    Q_INVOKABLE void deleteSelectedClips();
    Q_INVOKABLE void groupSelectedClips();
    Q_INVOKABLE void packTrackClips(int trackIndex);
    Q_INVOKABLE void attachTransitionToSelected(const QString &transitionId, int durationMs, const QString &direction, double intensity, const QString &easing);
    Q_INVOKABLE void attachEffectToSelected(const QString &effectId);
    Q_INVOKABLE void setSelectedClipVolume(double volume);
    Q_INVOKABLE void addKeyframeAtPlayhead();
    Q_INVOKABLE void addTrack(const QString &type);
    Q_INVOKABLE void removeTrack(int trackIndex);
    Q_INVOKABLE void renameTrack(int trackIndex, const QString &newName);
    Q_INVOKABLE void toggleTrackMute(int trackIndex);
    Q_INVOKABLE void toggleTrackLock(int trackIndex);
    Q_INVOKABLE void toggleTrackHidden(int trackIndex);
    Q_INVOKABLE void updateSelectedClipTransform(double posX, double posY, double scale, double rotation, double opacity);
    Q_INVOKABLE void resetSelectedClipTransform();
    Q_INVOKABLE void removeSelectedClip();

    const std::vector<TimelineClip> &allClips() const { return m_clips; }
    const std::vector<TimelineTrack> &allTracks() const { return m_tracks; }
    void loadClips(std::vector<TimelineClip> clips);
    void loadTracks(std::vector<TimelineTrack> tracks);
    void resetToDefaultTracks();

signals:
    void zoomChanged();
    void playheadChanged();
    void snapChanged();
    void activeToolChanged();
    void selectionChanged();
    void tracksChanged();
    void timelineChanged();

private:
    int findClipIndex(const QString &clipId) const;
    bool isTrackLocked(int trackIndex) const;
    qint64 snapTimeMs(qint64 candidateMs, const QString &ignoreClipId) const;

    UndoManager *m_undo = nullptr;
    std::vector<TimelineTrack> m_tracks;
    std::vector<TimelineClip> m_clips;
    double m_zoom = 1.0;
    qint64 m_playheadMs = 0;
    bool m_snapEnabled = true;
    QString m_activeTool = QStringLiteral("select");
    QString m_selectedClipId;
    QStringList m_selectedClipIds;
};

} // namespace mova
