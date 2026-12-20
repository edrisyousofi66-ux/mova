#pragma once

#include <QObject>
#include <QString>

#include "LocalizationManager.h"
#include "UndoManager.h"
#include "../project/ProjectManager.h"
#include "../media/MediaLibraryModel.h"
#include "../timeline/TimelineModel.h"
#include "../preview/PreviewController.h"
#include "../audio/AudioController.h"
#include "../effects/EffectsModel.h"
#include "../text/TextOverlayModel.h"
#include "../settings/SettingsManager.h"
#include "../transitions/TransitionEngine.h"
#include "../color/ColorGradingModel.h"
#include "../subtitles/SubtitleManager.h"
#include "../ai/LocalAIManager.h"
#include "../export/ExportEngine.h"

namespace mova {

class AppController : public QObject {
    Q_OBJECT
    Q_PROPERTY(QString appVersion READ appVersion CONSTANT)
    Q_PROPERTY(QString creatorCredit READ creatorCredit CONSTANT)
    Q_PROPERTY(QString activePage READ activePage WRITE setActivePage NOTIFY activePageChanged)

public:
    explicit AppController(QObject *parent = nullptr);

    QString appVersion() const { return QStringLiteral("2.0.0 (Pro Engine)"); }
    QString creatorCredit() const { return QStringLiteral("EDRIS YOUSOFI"); }
    QString activePage() const { return m_activePage; }
    void setActivePage(const QString &page);

    LocalizationManager *localization() { return &m_localization; }
    UndoManager *undoManager() { return &m_undo; }
    SettingsManager *settingsManager() { return &m_settings; }
    MediaLibraryModel *mediaLibrary() { return &m_media; }
    TimelineModel *timelineModel() { return &m_timeline; }
    ProjectManager *projectManager() { return &m_projects; }
    PreviewController *previewController() { return &m_preview; }
    AudioController *audioController() { return &m_audio; }
    EffectsModel *effectsModel() { return &m_effects; }
    TextOverlayModel *textOverlayModel() { return &m_text; }
    TransitionEngine *transitionEngine() { return &m_transitions; }
    ColorGradingModel *colorGrading() { return &m_color; }
    SubtitleManager *subtitleManager() { return &m_subtitles; }
    LocalAIManager *localAiManager() { return &m_ai; }
    ExportEngine *exportEngine() { return &m_export; }

    Q_INVOKABLE void openMediaInPreview(const QString &mediaId);
    Q_INVOKABLE void addMediaToTimeline(const QString &mediaId);
    Q_INVOKABLE void addTextOverlayToTimeline();

signals:
    void activePageChanged();

private:
    LocalizationManager m_localization;
    UndoManager m_undo;
    SettingsManager m_settings;
    MediaLibraryModel m_media;
    TimelineModel m_timeline;
    ProjectManager m_projects;
    PreviewController m_preview;
    AudioController m_audio;
    EffectsModel m_effects;
    TextOverlayModel m_text;
    TransitionEngine m_transitions;
    ColorGradingModel m_color;
    SubtitleManager m_subtitles;
    LocalAIManager m_ai;
    ExportEngine m_export;
    QString m_activePage = QStringLiteral("welcome");
};

} // namespace mova
