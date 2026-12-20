#include "EffectsModel.h"

namespace mova {

EffectsModel::EffectsModel(QObject *parent)
    : QAbstractListModel(parent)
{
    m_catalog = {
        {QStringLiteral("trans_cross_dissolve"), QStringLiteral("Cross Dissolve"), QStringLiteral("transitions"), QStringLiteral("Smooth opacity cross-fade between clips")},
        {QStringLiteral("trans_dip_black"), QStringLiteral("Dip to Black"), QStringLiteral("transitions"), QStringLiteral("Fade out to black and fade in")},
        {QStringLiteral("trans_slide_left"), QStringLiteral("Slide Left"), QStringLiteral("transitions"), QStringLiteral("Directional horizontal wipe transition")},
        {QStringLiteral("trans_zoom_in"), QStringLiteral("Zoom Transition"), QStringLiteral("transitions"), QStringLiteral("Dynamic scale-in cut transition")},
        {QStringLiteral("filter_cinema"), QStringLiteral("Cinema Contrast"), QStringLiteral("filters"), QStringLiteral("Deep shadows with filmic highlight rolloff")},
        {QStringLiteral("filter_mono"), QStringLiteral("Monochrome Noir"), QStringLiteral("filters"), QStringLiteral("High-contrast black and white grade")},
        {QStringLiteral("filter_warm"), QStringLiteral("Warm Tungsten"), QStringLiteral("filters"), QStringLiteral("Golden warmth for studio lighting")},
        {QStringLiteral("filter_cool"), QStringLiteral("Arctic Teal"), QStringLiteral("filters"), QStringLiteral("Cool modern cinematic color shift")},
        {QStringLiteral("color_exposure"), QStringLiteral("Exposure & Lift"), QStringLiteral("color"), QStringLiteral("Adjust highlight exposure and midtone lift")},
        {QStringLiteral("color_vibrance"), QStringLiteral("Smart Vibrance"), QStringLiteral("color"), QStringLiteral("Selective saturation enhancement")},
        {QStringLiteral("blur_gaussian"), QStringLiteral("Gaussian Blur"), QStringLiteral("blur"), QStringLiteral("Soft radial optical defocus")},
        {QStringLiteral("blur_vignette"), QStringLiteral("Optical Vignette"), QStringLiteral("blur"), QStringLiteral("Subtle edge darkening framing")}
    };
    rebuildVisible();
}

int EffectsModel::rowCount(const QModelIndex &parent) const
{
    if (parent.isValid()) return 0;
    return static_cast<int>(m_visible.size());
}

QVariant EffectsModel::data(const QModelIndex &index, int role) const
{
    if (!index.isValid() || index.row() < 0 || index.row() >= static_cast<int>(m_visible.size())) {
        return {};
    }
    const auto &e = m_catalog[m_visible[static_cast<size_t>(index.row())]];
    switch (role) {
    case IdRole: return e.id;
    case NameRole: return e.name;
    case CategoryRole: return e.category;
    case DescriptionRole: return e.description;
    default: return {};
    }
}

QHash<int, QByteArray> EffectsModel::roleNames() const
{
    return {
        {IdRole, "effectId"},
        {NameRole, "name"},
        {CategoryRole, "category"},
        {DescriptionRole, "description"}
    };
}

void EffectsModel::setCategoryFilter(const QString &cat)
{
    if (m_categoryFilter == cat) return;
    m_categoryFilter = cat;
    rebuildVisible();
    emit filterChanged();
}

void EffectsModel::setSearchQuery(const QString &query)
{
    if (m_searchQuery == query) return;
    m_searchQuery = query;
    rebuildVisible();
    emit filterChanged();
}

void EffectsModel::setActiveEffectId(const QString &id)
{
    if (m_activeEffectId == id) return;
    m_activeEffectId = id;
    emit activeEffectChanged();
}

void EffectsModel::rebuildVisible()
{
    beginResetModel();
    m_visible.clear();
    const QString needle = m_searchQuery.trimmed().toLower();
    for (size_t i = 0; i < m_catalog.size(); ++i) {
        const auto &e = m_catalog[i];
        if (m_categoryFilter != QStringLiteral("all") && e.category != m_categoryFilter) continue;
        if (!needle.isEmpty() && !e.name.toLower().contains(needle) && !e.description.toLower().contains(needle)) continue;
        m_visible.push_back(i);
    }
    endResetModel();
}

} // namespace mova
