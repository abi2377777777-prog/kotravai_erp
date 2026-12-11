import { createContext, useContext } from 'react';
import { getClusterMeta } from '../config/clusters';

const ClusterThemeContext = createContext(null);

export function ClusterThemeProvider({ clusterId, children }) {
  const cluster = getClusterMeta(clusterId);
  return (
    <ClusterThemeContext.Provider value={cluster}>
      {children}
    </ClusterThemeContext.Provider>
  );
}

export function useClusterTheme() {
  return useContext(ClusterThemeContext);
}
