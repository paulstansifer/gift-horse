import type { Request, Response } from '../src/shared/types';
import { handle } from './handlers';
import { SheetStore } from './sheetStore';

function json(resp: Response | { ok: true; message: string }) {
  return ContentService.createTextOutput(JSON.stringify(resp)).setMimeType(ContentService.MimeType.JSON);
}

export function doGet() {
  return json({ ok: true, message: 'Gift Horse backend is running.' });
}

export function doPost(e: GoogleAppsScript.Events.DoPost) {
  let body: (Request & { passphrase?: string }) | null = null;
  try {
    body = JSON.parse(e.postData.contents);
  } catch {
    return json({ ok: false, error: 'INVALID', message: 'Body must be JSON' });
  }
  const expected = PropertiesService.getScriptProperties().getProperty('PASSPHRASE');
  if (!expected) {
    return json({ ok: false, error: 'UNAUTHORIZED', message: 'PASSPHRASE script property is not set.' });
  }
  if (!body || body.passphrase !== expected) {
    return json({ ok: false, error: 'UNAUTHORIZED', message: 'Wrong passphrase.' });
  }
  const { passphrase: _omit, ...req } = body;
  const store = new SheetStore(SpreadsheetApp.getActiveSpreadsheet());
  return json(
    handle(req as Request, store, {
      newId: () => Utilities.getUuid(),
      now: () => new Date().toISOString(),
    }),
  );
}
