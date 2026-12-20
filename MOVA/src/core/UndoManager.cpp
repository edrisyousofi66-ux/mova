#include "UndoManager.h"

namespace mova {

UndoManager::UndoManager(QObject *parent)
    : QObject(parent)
{
}

void UndoManager::push(UndoCommand command)
{
    m_undoStack.push_back(std::move(command));
    if (m_undoStack.size() > kMaxHistory) {
        m_undoStack.erase(m_undoStack.begin());
    }
    m_redoStack.clear();
    emit stateChanged();
}

QString UndoManager::undoText() const
{
    return m_undoStack.empty() ? QString() : m_undoStack.back().description;
}

QString UndoManager::redoText() const
{
    return m_redoStack.empty() ? QString() : m_redoStack.back().description;
}

void UndoManager::undo()
{
    if (m_undoStack.empty()) {
        return;
    }

    UndoCommand cmd = std::move(m_undoStack.back());
    m_undoStack.pop_back();
    if (cmd.undoFn) {
        cmd.undoFn();
    }
    m_redoStack.push_back(std::move(cmd));
    emit stateChanged();
}

void UndoManager::redo()
{
    if (m_redoStack.empty()) {
        return;
    }

    UndoCommand cmd = std::move(m_redoStack.back());
    m_redoStack.pop_back();
    if (cmd.redoFn) {
        cmd.redoFn();
    }
    m_undoStack.push_back(std::move(cmd));
    emit stateChanged();
}

void UndoManager::clear()
{
    m_undoStack.clear();
    m_redoStack.clear();
    emit stateChanged();
}

} // namespace mova
