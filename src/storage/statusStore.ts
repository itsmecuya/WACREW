import { join } from 'node:path';
import { writeJsonAtomicNode } from './atomic.js';

export type ConnectionState = 'open' | 'connecting' | 'qr' | 'close' | 'logged_out' | 'unknown';

export interface CollectorStatus {
  connection: ConnectionState;
  /** String do QR para o painel renderizar; null quando não há pareamento pendente. */
  qr: string | null;
  pairingCode?: string | null;
  lastConnectedAt?: string | null;
  lastError?: string | null;
  accountJid?: string | null;
  authenticated?: boolean;
  hasSession?: boolean;
  manualDisconnect?: boolean;
  sessionEncrypted?: boolean;
  watchedCount: number;
  updatedAt: string;
}

export interface StatusExtra {
  pairingCode?: string | null;
  lastConnectedAt?: string | null;
  lastError?: string | null;
  accountJid?: string | null;
  authenticated?: boolean;
  hasSession?: boolean;
  manualDisconnect?: boolean;
  sessionEncrypted?: boolean;
}

/**
 * Publica o estado do coletor em `<dataDir>/.collector-status.json`.
 * O painel lê esse arquivo para mostrar conexão e QR no navegador.
 */
export class StatusStore {
  private readonly path: string;
  private connection: ConnectionState = 'unknown';
  private qr: string | null = null;
  private pairingCode: string | null = null;
  private lastConnectedAt: string | null = null;
  private lastError: string | null = null;
  private accountJid: string | null = null;
  private authenticated = false;
  private hasSession = false;
  private manualDisconnect = false;
  private sessionEncrypted = false;
  private watchedCount = 0;

  constructor(dataDir: string) {
    this.path = join(dataDir, '.collector-status.json');
  }

  async setConnection(
    connection: string | undefined,
    qr: string | null,
    extra: StatusExtra = {},
  ): Promise<void> {
    this.qr = qr;
    if (qr) this.connection = 'qr';
    else if (connection === 'open') this.connection = 'open';
    else if (connection === 'connecting') this.connection = 'connecting';
    else if (connection === 'close') this.connection = 'close';
    else if (connection === 'logged_out') this.connection = 'logged_out';

    if (extra.pairingCode !== undefined) this.pairingCode = extra.pairingCode;
    if (extra.lastConnectedAt !== undefined && extra.lastConnectedAt !== null) {
      this.lastConnectedAt = extra.lastConnectedAt;
    }
    if (extra.lastError !== undefined) this.lastError = extra.lastError;
    if (extra.accountJid !== undefined) this.accountJid = extra.accountJid;
    if (extra.authenticated !== undefined) this.authenticated = extra.authenticated;
    if (extra.hasSession !== undefined) this.hasSession = extra.hasSession;
    if (extra.manualDisconnect !== undefined) this.manualDisconnect = extra.manualDisconnect;
    if (extra.sessionEncrypted !== undefined) this.sessionEncrypted = extra.sessionEncrypted;

    await this.flush();
  }

  async setWatchedCount(count: number): Promise<void> {
    this.watchedCount = count;
    await this.flush();
  }

  private async flush(): Promise<void> {
    const status: CollectorStatus = {
      connection: this.connection,
      qr: this.qr,
      pairingCode: this.pairingCode,
      lastConnectedAt: this.lastConnectedAt,
      lastError: this.lastError,
      accountJid: this.accountJid,
      authenticated: this.authenticated,
      hasSession: this.hasSession,
      manualDisconnect: this.manualDisconnect,
      sessionEncrypted: this.sessionEncrypted,
      watchedCount: this.watchedCount,
      updatedAt: new Date().toISOString(),
    };
    await writeJsonAtomicNode(this.path, status);
  }
}
