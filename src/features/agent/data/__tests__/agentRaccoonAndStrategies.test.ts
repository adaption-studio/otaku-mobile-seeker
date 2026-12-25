import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  AGENT_CREATE_TEMPLATES,
  AGENT_MARK_COLORS,
  RACCOON_FORMS,
  randomAgentStrategy,
} from '../agentStrategies';
import { hueOfHex, satOfHex } from '../raccoonColorMath';

describe('Raccoon avatar assets, color math, and agent strategy presets', () => {
  test('all 10 raccoon body & tail PNG assets exist and are valid 640x640 PNGs', () => {
    const assetsDir = join(process.cwd(), 'assets', 'raccoon');

    for (const form of RACCOON_FORMS) {
      for (const fileName of [`${form.id}.png`, `${form.id}-tail.png`]) {
        const fullPath = join(assetsDir, fileName);

        expect(existsSync(fullPath)).toBe(true);

        const bytes = readFileSync(fullPath);

        // PNG signature: 89 50 4E 47
        expect(bytes[0]).toBe(0x89);
        expect(bytes[1]).toBe(0x50);
        expect(bytes[2]).toBe(0x4e);
        expect(bytes[3]).toBe(0x47);

        const width = bytes.readUInt32BE(16);
        const height = bytes.readUInt32BE(20);

        expect(width).toBe(640);
        expect(height).toBe(640);
      }
    }
  });

  test('hueOfHex and satOfHex map all 6 agent swatches accurately including zero-saturation Silver', () => {
    expect(satOfHex('#D9D9D9')).toBe(0);
    expect(hueOfHex('#D9D9D9')).toBe(0);

    expect(hueOfHex('#FFCC00')).toBe(48);
    expect(satOfHex('#FFCC00')).toBeGreaterThan(0.95);

    expect(hueOfHex('#0088FF')).toBe(208);
    expect(hueOfHex('#34C759')).toBe(135);
    expect(hueOfHex('#CB30E0')).toBe(293);
    expect(hueOfHex('#FF383C')).toBe(359);

    for (const swatch of AGENT_MARK_COLORS) {
      expect(hueOfHex(swatch.value)).toBeGreaterThanOrEqual(0);
      expect(hueOfHex(swatch.value)).toBeLessThan(360);
      expect(satOfHex(swatch.value)).toBeGreaterThanOrEqual(0);
      expect(satOfHex(swatch.value)).toBeLessThanOrEqual(1);
    }
  });

  test('all 6 create-agent templates and randomAgentStrategy return non-empty instructions', () => {
    expect(AGENT_CREATE_TEMPLATES.length).toBe(6);

    for (const tpl of AGENT_CREATE_TEMPLATES) {
      expect(tpl.title.length).toBeGreaterThan(0);
      expect(tpl.instructions.length).toBeGreaterThan(40);
    }

    const picked = randomAgentStrategy();

    expect(picked.instructions.length).toBeGreaterThan(40);
  });
});
