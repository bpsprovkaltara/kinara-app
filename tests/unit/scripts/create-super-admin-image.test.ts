/**
 * Image produksi tidak membawa `src/`. Setiap berkas yang diimpor perintah
 * `super-admin:create` harus disalin di Dockerfile, kalau tidak perintah baru
 * gagal di terminal produksi.
 */
import { expect, it } from 'bun:test';
import { dirname, relative, resolve } from 'node:path';

it('Dockerfile menyalin perintah super-admin:create beserta semua impornya', async () => {
  const dockerfile = await Bun.file('Dockerfile').text();
  const runner = dockerfile.slice(dockerfile.indexOf('FROM base AS runner'));
  const queue = ['scripts/create-super-admin.ts'];
  const seen = new Set<string>();
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (file.endsWith('generated-client')) {
      expect(runner).toContain(`/app/${file} ./${file}`);
      continue;
    }
    expect(runner, `${file} belum disalin di Dockerfile`).toContain(`/app/${file} ./${file}`);
    // scanImports membuang `import type`, sama seperti saat dijalankan Bun.
    for (const { path } of new Bun.Transpiler({ loader: 'ts' }).scanImports(await Bun.file(file).text())) {
      if (path.startsWith('node:')) continue;
      expect(path, `${file}: impor alias tidak terbaca tanpa tsconfig`).toStartWith('.');
      const target = relative(process.cwd(), resolve(dirname(file), path));
      queue.push(target.endsWith('generated-client') ? target : `${target}.ts`);
    }
  }
  expect(seen.size).toBe(5);
});
