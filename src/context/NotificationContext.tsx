import React, { createContext, useCallback, useContext, useState } from 'react';

export type NotificationTone = 'info' | 'success' | 'warning' | 'alert';

export interface NotificationItem {
  id: string;
  title: string;
  message?: string;
  tone: NotificationTone;
}

interface NotificationContextValue {
  items: NotificationItem[];
  notify: (input: Omit<NotificationItem, 'id'>) => void;
  dismiss: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((input: Omit<NotificationItem, 'id'>) => {
    const id = `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setItems((prev) => [...prev.slice(-3), { ...input, id }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  return (
    <NotificationContext.Provider value={{ items, notify, dismiss }}>
      {children}
    </NotificationContext.Provider>
  );
};

export function useNotification(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return ctx;
}
