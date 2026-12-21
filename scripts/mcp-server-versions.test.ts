import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// O server.json do registry MCP repete a versão do pacote em dois lugares e o
// identifier do pacote npm. Nada além deste teste garante que os três valores
// continuem iguais depois de um bump de versão.
const mcpDir = path.resolve(import.meta.dirname, '..', 'packages', 'mcp');

const readJson = <T>(name: string): T =>
  JSON.parse(fs.readFileSync(path.join(mcpDir, name), 'utf8')) as T;

type McpPackage = { name: string; version: string };

type McpServer = {
  version: string;
  packages?: Array<{ registryType?: string; identifier?: string; version?: string }>;
};

const pkg = readJson<McpPackage>('package.json');
const server = readJson<McpServer>('server.json');
const entry = server.packages?.[0];

describe('packages/mcp: entrada do registry MCP', () => {
  it('aponta o identifier para o nome do pacote npm', () => {
    expect(entry?.registryType).toBe('npm');
    expect(entry?.identifier).toBe(pkg.name);
  });

  it('repete a versão do package.json nas duas posições do server.json', () => {
    expect(server.version).toBe(pkg.version);
    expect(entry?.version).toBe(pkg.version);
  });
});
