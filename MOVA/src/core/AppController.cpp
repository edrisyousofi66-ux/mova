#include "AppController.h"

namespace mova {

AppController::AppController(QObject *parent)
    : QObject(parent)
    , m_timeline(&m_undo, this)
    , m_projects(&m_media, &m_timeline, this)
{
    m_localization.setLanguage(m_settings.language());
    m_projects.setAutoSaveIntervalSec(m_settings.autoSaveIntervalSec());

    connect(&m_settings, &SettingsManager::languageUpdated,
            &m_localization, &LocalizationManager::setLanguage);

    connect(&m_settings, &SettingsManager::settingsChanged, this, [this]() {
        m_projects.setAutoSaveIntervalSec(m_settings.autoSaveIntervalSec());
    });

    connect(&m_media, &MediaLibraryModel::libraryChanged, &m_projects, &ProjectManager::markDirty);
    connect(&m_timeline, &TimelineModel::timelineChanged, &m_projects, &ProjectManager::markDirty);

    connect(&m_audio, &AudioController::audioChanged, this, [this]() {
        m_preview.setVolume(m_audio.masterVolume());
        m_preview.setMuted(m_audio.isMuted());
    });

    connect(&m_preview, &PreviewController::positionChanged, this, [this]() {
        m_timeline.setPlayheadMs(m_preview.positionMs());
    });

    connect(&m_projects, &ProjectManager::projectChanged, this, [this]() {
        if (m_projects.hasOpenProject()) {
            m_preview.setFrameRate(m_projects.frameRate());
            setActivePage(QStringLiteral("editor"));
        } else {
            setActivePage(QStringLiteral("welcome"));
        }
    });
}

void AppController::setActivePage(const QString &page)
{
    if (m_activePage == page) return;
    m_activePage = page;
    emit activePageChanged();
}

void AppController::openMediaInPreview(const QString &mediaId)
{
    const QVariantMap item = m_media.getItemById(mediaId);
    if (item.isEmpty()) return;

    const QUrl url = item.value(QStringLiteral("fileUrl")).toUrl();
    const QString category = item.value(QStringLiteral("category")).toString();
    const qint64 duration = item.value(QStringLiteral("durationMs")).toLongLong();

    m_preview.loadMedia(url, category, duration);
    if (category == QStringLiteral("audio") || category == QStringLiteral("video")) {
        m_audio.extractWaveform(url);
    }
}

void AppController::addMediaToTimeline(const QString &mediaId)
{
    const QVariantMap item = m_media.getItemById(mediaId);
    if (item.isEmpty()) return;

    m_timeline.addClipFromMedia(
        mediaId,
        item.value(QStringLiteral("name")).toString(),
        item.value(QStringLiteral("category")).toString(),
        item.value(QStringLiteral("durationMs")).toLongLong()
    );
    openMediaInPreview(mediaId);
}

void AppController::addTextOverlayToTimeline()
{
    m_text.setVisible(true);
    m_timeline.addTextClip(m_text.text());
}

} // namespace mova
