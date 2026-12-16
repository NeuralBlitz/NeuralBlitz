#!/usr/bin/env node
import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {verifyEvidence, MAX_BYTES, MAX_TRUST_BYTES} from './index.mjs';
const usage = 'Usage: nb-evidence-verify --evidence FILE --trust FILE --pin SHA256_HEX';
async function boundedRead(path, limit) {
  const file = await open(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > limit) throw new Error('FILE_NOT_REGULAR_OR_TOO_LARGE');
    const buffer = Buffer.alloc(limit + 1);
    let offset = 0;
    while (offset <= limit) {
      const {bytesRead} = await file.read(buffer, offset, buffer.length - offset, null);
      if (bytesRead === 0) break;
      offset += bytesRead;
      if (offset > limit) throw new Error('FILE_TOO_LARGE');
    }
    return new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(buffer.subarray(0, offset));
  } finally { await file.close(); }
}
try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') console.log(usage);
  else {
    if (args.length !== 6) throw new Error('USAGE');
    const values = Object.create(null);
    for (let i = 0; i < args.length; i += 2) {
      if (!['--evidence','--trust','--pin'].includes(args[i]) || Object.hasOwn(values,args[i]) || !args[i+1]) throw new Error('USAGE');
      values[args[i]] = args[i+1];
    }
    if (!/^[0-9a-f]{64}$/.test(values['--pin'] ?? '')) throw new Error('USAGE');
    const evidence = await boundedRead(values['--evidence'], MAX_BYTES);
    const trust = await boundedRead(values['--trust'], MAX_TRUST_BYTES);
    const result = await verifyEvidence(evidence, trust, values['--pin']);
    console.log(JSON.stringify(result,null,2));
    process.exitCode = result.valid ? 0 : 1;
  }
} catch {
  console.error('Input or usage error. '+usage);
  process.exitCode = 2;
}
