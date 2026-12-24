import ExpoModulesCore

private let actionReceived = Notification.Name("TickQuickActionReceived")

/// 앱이 꺼져 있다가 빠른 동작으로 켜지면 JS보다 동작이 먼저 온다. JS가 꺼내 갈 때까지 들고 있는다.
@MainActor private var pendingAction: String?

public class QuickActionsAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    performActionFor shortcutItem: UIApplicationShortcutItem,
    completionHandler: @escaping (Bool) -> Void
  ) {
    pendingAction = shortcutItem.type
    NotificationCenter.default.post(name: actionReceived, object: nil)
    completionHandler(true)
  }
}

public class QuickActionsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TickQuickActions")

    Events("onAction")

    AsyncFunction("take") { @MainActor () -> String? in
      defer { pendingAction = nil }
      return pendingAction
    }

    OnStartObserving {
      NotificationCenter.default.addObserver(
        self, selector: #selector(self.notify), name: actionReceived, object: nil)
    }

    OnStopObserving {
      NotificationCenter.default.removeObserver(self, name: actionReceived, object: nil)
    }
  }

  @objc private func notify() {
    sendEvent("onAction")
  }
}
