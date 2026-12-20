#pragma once

#include <QObject>
#include <QString>
#include <QVariantMap>

namespace mova {

class LocalizationManager : public QObject {
    Q_OBJECT
    Q_PROPERTY(QString language READ language WRITE setLanguage NOTIFY languageChanged)
    Q_PROPERTY(bool isRtl READ isRtl NOTIFY languageChanged)
    Q_PROPERTY(QVariantMap strings READ strings NOTIFY languageChanged)

public:
    explicit LocalizationManager(QObject *parent = nullptr);

    QString language() const { return m_language; }
    bool isRtl() const { return m_language == QStringLiteral("fa") || m_language == QStringLiteral("prs"); }
    QVariantMap strings() const { return m_strings; }

    Q_INVOKABLE void setLanguage(const QString &langCode);
    Q_INVOKABLE QString trKey(const QString &key) const;

signals:
    void languageChanged();

private:
    void rebuildDictionary();

    QString m_language = QStringLiteral("en");
    QVariantMap m_strings;
};

} // namespace mova
