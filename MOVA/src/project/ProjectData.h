#pragma once

#include <QDateTime>
#include <QString>

namespace mova {

struct ProjectMetadata {
    QString id;
    QString name;
    QString filePath;
    int width = 1920;
    int height = 1080;
    double frameRate = 30.0;
    QDateTime createdAt;
    QDateTime updatedAt;

    QString resolutionLabel() const {
        return QStringLiteral("%1x%2").arg(width).arg(height);
    }
};

} // namespace mova
