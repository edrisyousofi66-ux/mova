#pragma once

#include <QObject>
#include <QProcess>
#include <QString>
#include <QVariantList>

namespace mova {

class LocalAIManager : public QObject {
    Q_OBJECT
    Q_PROPERTY(bool busy READ isBusy NOTIFY stateChanged)
    Q_PROPERTY(QString statusMessage READ statusMessage NOTIFY stateChanged)
    Q_PROPERTY(bool whisperAvailable READ whisperAvailable CONSTANT)

public:
    explicit LocalAIManager(QObject *parent = nullptr);

    bool isBusy() const { return m_busy; }
    QString statusMessage() const { return m_statusMessage; }
    bool whisperAvailable() const;

    // 100% Free & Local Analysis Engines (FFmpeg + optional local whisper.cpp / ONNX)
    Q_INVOKABLE QVariantList detectSilences(const QString &mediaPath, double noiseDb = -35.0, double minDurationSec = 0.6);
    Q_INVOKABLE QVariantList detectScenes(const QString &mediaPath, double threshold = 0.35);
    Q_INVOKABLE QVariantMap computeSmartReframe(int srcWidth, int srcHeight, const QString &targetAspect);
    Q_INVOKABLE QString buildVoiceEnhancementFilter() const;
    Q_INVOKABLE bool runLocalWhisperSubtitles(const QString &mediaPath, const QString &modelBinPath, const QString &outputSrtPath);

signals:
    void stateChanged();

private:
    bool m_busy = false;
    QString m_statusMessage;
};

} // namespace mova
