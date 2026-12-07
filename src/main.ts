#!/usr/bin/env node
import { dependancesParDefaut, executer } from './cli';

executer(process.argv.slice(2), dependancesParDefaut()).then(
  (code) => {
    process.exitCode = code;
  },
  (erreur: unknown) => {
    process.stderr.write(`${String(erreur)}\n`);
    process.exitCode = 1;
  },
);
