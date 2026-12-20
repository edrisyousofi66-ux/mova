#pragma once

#include "MediaItem.h"
#include <QString>

namespace mova {

class FFmpegProbe {
public:
    static MediaItem inspectFile(const QString &filePath);
    static QString detectCategory(const QString &filePath);
    static QString generateThumbnail(const QString &filePath, const QString &category, const QString &id);
};

} // namespace mova
