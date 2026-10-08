import { AppToast, type ToastVariant } from "@/design/components/AppToast";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, View } from "react-native";

type Notification = {
  id: number;
  variant: ToastVariant;
  title: string;
  message?: string;
  duration: number;
};

type NotificationContextValue = {
  showNotification: (
    variant: ToastVariant,
    title: string,
    message?: string,
    duration?: number,
  ) => void;
  showSuccess: (title: string, message?: string, duration?: number) => void;
  showError: (title: string, message?: string, duration?: number) => void;
  showWarning: (title: string, message?: string, duration?: number) => void;
  dismiss: () => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(
  null,
);

const DEFAULT_DURATION = 5000;

/**
 * App-level in-app notifications. Shows one toast at a time; `AppToast` owns the
 * enter/exit animation and auto-dismiss timer.
 */
export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notification, setNotification] = useState<Notification | null>(null);

  const dismiss = useCallback(() => {
    setNotification(null);
  }, []);

  const showNotification = useCallback(
    (
      variant: ToastVariant,
      title: string,
      message?: string,
      duration = DEFAULT_DURATION,
    ) => {
      setNotification({ id: Date.now(), variant, title, message, duration });
    },
    [],
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      showNotification,
      showSuccess: (title, message, duration) =>
        showNotification("success", title, message, duration),
      showError: (title, message, duration) =>
        showNotification("error", title, message, duration),
      showWarning: (title, message, duration) =>
        showNotification("warning", title, message, duration),
      dismiss,
    }),
    [showNotification, dismiss],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {notification !== null ? (
        <View pointerEvents="box-none" style={styles.host}>
          <AppToast
            key={notification.id}
            variant={notification.variant}
            title={notification.title}
            message={notification.message}
            duration={notification.duration}
            onDismiss={dismiss}
          />
        </View>
      ) : null}
    </NotificationContext.Provider>
  );
}

const styles = StyleSheet.create({
  // Full-window overlay so the toast is always the top layer, above navigator
  // screens, while letting touches through everywhere except the toast itself.
  host: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
});

export function useNotification() {
  const context = useContext(NotificationContext);

  if (context === null) {
    throw new Error("useNotification must be used within NotificationProvider");
  }

  return context;
}
