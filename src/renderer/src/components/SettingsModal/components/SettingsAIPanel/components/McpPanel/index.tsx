import React from 'react';
import { ConnectionPermissions } from './components/ConnectionPermissions';
import { ServerSettings } from './components/ServerSettings';
import styles from './styles.module.css';

export const McpPanel = () => (
  <div className={styles.panel}>
    <ServerSettings />
    <ConnectionPermissions />
  </div>
);
