#pragma once

#include <QObject>
#include <QString>
#include <functional>
#include <memory>
#include <vector>

namespace mova {

struct UndoCommand {
    QString description;
    std::function<void()> undoFn;
    std::function<void()> redoFn;
};

class UndoManager : public QObject {
    Q_OBJECT
    Q_PROPERTY(bool canUndo READ canUndo NOTIFY stateChanged)
    Q_PROPERTY(bool canRedo READ canRedo NOTIFY stateChanged)
    Q_PROPERTY(QString undoText READ undoText NOTIFY stateChanged)
    Q_PROPERTY(QString redoText READ redoText NOTIFY stateChanged)

public:
    explicit UndoManager(QObject *parent = nullptr);

    void push(UndoCommand command);
    bool canUndo() const { return !m_undoStack.empty(); }
    bool canRedo() const { return !m_redoStack.empty(); }
    QString undoText() const;
    QString redoText() const;

    Q_INVOKABLE void undo();
    Q_INVOKABLE void redo();
    Q_INVOKABLE void clear();

signals:
    void stateChanged();

private:
    static constexpr size_t kMaxHistory = 100;
    std::vector<UndoCommand> m_undoStack;
    std::vector<UndoCommand> m_redoStack;
};

} // namespace mova
