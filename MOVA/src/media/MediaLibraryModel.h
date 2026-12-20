#pragma once

#include "MediaItem.h"

#include <QAbstractListModel>
#include <QUrl>
#include <vector>

namespace mova {

class MediaLibraryModel : public QAbstractListModel {
    Q_OBJECT
    Q_PROPERTY(QString categoryFilter READ categoryFilter WRITE setCategoryFilter NOTIFY filterChanged)
    Q_PROPERTY(QString searchQuery READ searchQuery WRITE setSearchQuery NOTIFY filterChanged)
    Q_PROPERTY(int totalCount READ totalCount NOTIFY libraryChanged)

public:
    enum Roles {
        IdRole = Qt::UserRole + 1,
        NameRole,
        FilePathRole,
        FileUrlRole,
        CategoryRole,
        DurationMsRole,
        DurationTextRole,
        ResolutionRole,
        CodecRole,
        ThumbnailUrlRole
    };

    explicit MediaLibraryModel(QObject *parent = nullptr);

    int rowCount(const QModelIndex &parent = QModelIndex()) const override;
    QVariant data(const QModelIndex &index, int role = Qt::DisplayRole) const override;
    QHash<int, QByteArray> roleNames() const override;

    QString categoryFilter() const { return m_categoryFilter; }
    QString searchQuery() const { return m_searchQuery; }
    int totalCount() const { return static_cast<int>(m_allItems.size()); }

    void setCategoryFilter(const QString &category);
    void setSearchQuery(const QString &query);

    Q_INVOKABLE void importFiles(const QList<QUrl> &fileUrls);
    Q_INVOKABLE void removeItem(const QString &mediaId);
    Q_INVOKABLE QVariantMap getItemById(const QString &mediaId) const;

    const std::vector<MediaItem> &allItems() const { return m_allItems; }
    void loadItems(std::vector<MediaItem> items);
    void clear();

signals:
    void filterChanged();
    void libraryChanged();

private:
    void rebuildVisibleIndices();
    static QString formatDuration(int64_t ms);

    std::vector<MediaItem> m_allItems;
    std::vector<size_t> m_visibleIndices;
    QString m_categoryFilter = QStringLiteral("all");
    QString m_searchQuery;
};

} // namespace mova
