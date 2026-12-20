#include <QGuiApplication>
#include <QQmlApplicationEngine>
#include <QQmlContext>
#include <QQuickStyle>
#include <QIcon>
#include <QFont>

#include "core/AppController.h"

int main(int argc, char *argv[])
{
    QGuiApplication app(argc, argv);

    app.setOrganizationName(QStringLiteral("MOVA"));
    app.setOrganizationDomain(QStringLiteral("mova.local"));
    app.setApplicationName(QStringLiteral("MOVA"));
    app.setApplicationVersion(QStringLiteral("2.0.0"));
    app.setWindowIcon(QIcon(QStringLiteral(":/mova/icons/mova_logo.svg")));

    QQuickStyle::setStyle(QStringLiteral("Basic"));

    QFont defaultFont(QStringLiteral("Segoe UI"), 10);
    app.setFont(defaultFont);

    mova::AppController controller;

    QQmlApplicationEngine engine;
    engine.rootContext()->setContextProperty(QStringLiteral("AppController"), &controller);
    engine.rootContext()->setContextProperty(QStringLiteral("L10n"), controller.localization());
    engine.rootContext()->setContextProperty(QStringLiteral("UndoManager"), controller.undoManager());
    engine.rootContext()->setContextProperty(QStringLiteral("ProjectManager"), controller.projectManager());
    engine.rootContext()->setContextProperty(QStringLiteral("MediaLibrary"), controller.mediaLibrary());
    engine.rootContext()->setContextProperty(QStringLiteral("TimelineModel"), controller.timelineModel());
    engine.rootContext()->setContextProperty(QStringLiteral("PreviewController"), controller.previewController());
    engine.rootContext()->setContextProperty(QStringLiteral("AudioController"), controller.audioController());
    engine.rootContext()->setContextProperty(QStringLiteral("EffectsModel"), controller.effectsModel());
    engine.rootContext()->setContextProperty(QStringLiteral("TextOverlayModel"), controller.textOverlayModel());
    engine.rootContext()->setContextProperty(QStringLiteral("TransitionEngine"), controller.transitionEngine());
    engine.rootContext()->setContextProperty(QStringLiteral("ColorGrading"), controller.colorGrading());
    engine.rootContext()->setContextProperty(QStringLiteral("SubtitleManager"), controller.subtitleManager());
    engine.rootContext()->setContextProperty(QStringLiteral("LocalAI"), controller.localAiManager());
    engine.rootContext()->setContextProperty(QStringLiteral("ExportEngine"), controller.exportEngine());
    engine.rootContext()->setContextProperty(QStringLiteral("SettingsManager"), controller.settingsManager());

    QObject::connect(
        &engine,
        &QQmlApplicationEngine::objectCreationFailed,
        &app,
        []() { QCoreApplication::exit(-1); },
        Qt::QueuedConnection
    );

    engine.loadFromModule(QStringLiteral("MOVA"), QStringLiteral("Main"));

    return app.exec();
}
