#pragma once

#include <QObject>
#include <QVariantList>
#include <QUrl>

namespace mova {

class AudioController : public QObject {
    Q_OBJECT
    Q_PROPERTY(double masterVolume READ masterVolume WRITE setMasterVolume NOTIFY audioChanged)
    Q_PROPERTY(double gainDb READ gainDb WRITE setGainDb NOTIFY audioChanged)
    Q_PROPERTY(double pan READ pan WRITE setPan NOTIFY audioChanged)
    Q_PROPERTY(bool muted READ isMuted WRITE setMuted NOTIFY audioChanged)
    Q_PROPERTY(QVariantList waveformPeaks READ waveformPeaks NOTIFY waveformChanged)

public:
    explicit AudioController(QObject *parent = nullptr);

    double masterVolume() const { return m_masterVolume; }
    double gainDb() const { return m_gainDb; }
    double pan() const { return m_pan; }
    bool isMuted() const { return m_muted; }
    QVariantList waveformPeaks() const { return m_waveformPeaks; }

    void setMasterVolume(double value);
    void setGainDb(double db);
    void setPan(double value);
    void setMuted(bool muted);

    Q_INVOKABLE void extractWaveform(const QUrl &mediaUrl);
    Q_INVOKABLE void resetAudio();

signals:
    void audioChanged();
    void waveformChanged();

private:
    double m_masterVolume = 0.85;
    double m_gainDb = 0.0;
    double m_pan = 0.0; // -1.0 (L) to +1.0 (R)
    bool m_muted = false;
    QVariantList m_waveformPeaks;
};

} // namespace mova
