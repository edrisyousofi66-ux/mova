#pragma once

#include <QAbstractListModel>
#include <QString>
#include <vector>

namespace mova {

struct EffectDescriptor {
    QString id;
    QString name;
    QString category; // "transitions" | "filters" | "color" | "blur"
    QString description;
};

class EffectsModel : public QAbstractListModel {
    Q_OBJECT
    Q_PROPERTY(QString categoryFilter READ categoryFilter WRITE setCategoryFilter NOTIFY filterChanged)
    Q_PROPERTY(QString searchQuery READ searchQuery WRITE setSearchQuery NOTIFY filterChanged)
    Q_PROPERTY(QString activeEffectId READ activeEffectId WRITE setActiveEffectId NOTIFY activeEffectChanged)

public:
    enum Roles {
        IdRole = Qt::UserRole + 1,
        NameRole,
        CategoryRole,
        DescriptionRole
    };

    explicit EffectsModel(QObject *parent = nullptr);

    int rowCount(const QModelIndex &parent = QModelIndex()) const override;
    QVariant data(const QModelIndex &index, int role = Qt::DisplayRole) const override;
    QHash<int, QByteArray> roleNames() const override;

    QString categoryFilter() const { return m_categoryFilter; }
    QString searchQuery() const { return m_searchQuery; }
    QString activeEffectId() const { return m_activeEffectId; }

    void setCategoryFilter(const QString &cat);
    void setSearchQuery(const QString &query);
    void setActiveEffectId(const QString &id);

signals:
    void filterChanged();
    void activeEffectChanged();

private:
    void rebuildVisible();

    std::vector<EffectDescriptor> m_catalog;
    std::vector<size_t> m_visible;
    QString m_categoryFilter = QStringLiteral("all");
    QString m_searchQuery;
    QString m_activeEffectId;
};

} // namespace mova
