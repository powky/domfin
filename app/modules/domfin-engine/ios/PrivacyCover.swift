import UIKit

/// Covers Domfin while it isn't in front, so its amounts show neither in the
/// app switcher nor behind Control Center: the launch screen, in a window over
/// everything the app shows, its menus and the file picker included.
///
/// Here and not in JavaScript, which may not be on time for the picture iOS
/// takes of the app as it leaves.
@MainActor
final class PrivacyCover {
  static let shared = PrivacyCover()

  /// The system is asking for Face ID over the app. iOS counts that as being
  /// out of front, and covering it then would only make it blink.
  var prompting = false

  private var cover: UIWindow?
  private var observers: [NSObjectProtocol] = []

  func start() {
    // On a Mac, the app stays in sight next to the others.
    guard observers.isEmpty, !ProcessInfo.processInfo.isiOSAppOnMac else { return }
    observe(UIScene.willDeactivateNotification) { cover, scene in
      if !cover.prompting { cover.show(over: scene) }
    }
    // Leaving with the prompt up is leaving all the same.
    observe(UIScene.didEnterBackgroundNotification) { cover, scene in cover.show(over: scene) }
    observe(UIScene.didActivateNotification) { cover, _ in
      cover.prompting = false
      cover.hide()
    }
  }

  private func observe(_ name: Notification.Name, _ act: @escaping @MainActor (PrivacyCover, UIWindowScene) -> Void) {
    observers.append(
      NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] notification in
        MainActor.assumeIsolated {
          guard let self, let scene = notification.object as? UIWindowScene else { return }
          act(self, scene)
        }
      })
  }

  private func show(over scene: UIWindowScene) {
    guard cover == nil else { return }
    let window = UIWindow(windowScene: scene)
    window.windowLevel = .alert + 1
    // In the theme picked in Domfin, which may not be the phone's.
    window.overrideUserInterfaceStyle = scene.keyWindow?.overrideUserInterfaceStyle ?? .unspecified
    window.rootViewController = Self.launchScreen()
    // Not the key window: the app's keeps the keyboard.
    window.isHidden = false
    cover = window
  }

  private func hide() {
    guard let window = cover else { return }
    cover = nil
    window.isUserInteractionEnabled = false
    UIView.animate(withDuration: 0.2) {
      window.alpha = 0
    } completion: { _ in
      window.isHidden = true
    }
  }

  private static func launchScreen() -> UIViewController {
    if let name = Bundle.main.object(forInfoDictionaryKey: "UILaunchStoryboardName") as? String,
      Bundle.main.path(forResource: name, ofType: "storyboardc") != nil,
      let screen = UIStoryboard(name: name, bundle: nil).instantiateInitialViewController() {
      return screen
    }
    let plain = UIViewController()
    plain.view.backgroundColor = .systemBackground
    return plain
  }
}
