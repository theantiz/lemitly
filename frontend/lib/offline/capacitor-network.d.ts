declare module '@capacitor/network' {
  export const Network: {
    getStatus: () => Promise<{ connected: boolean }>;
    addListener: (
      event: 'networkStatusChange',
      listener: (status: { connected: boolean }) => void
    ) => Promise<{ remove: () => void }>;
  };
}
