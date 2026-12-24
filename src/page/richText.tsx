import { Fragment, type ReactNode } from 'react';
import { t } from '../shared/i18n.ts';
import type { MessageKey } from '../shared/i18n.ts';

/**
 * Translates a key and substitutes `{name}` placeholders with React nodes (plain values stay text),
 * so one translated sentence can carry <strong>/<code> emphasis without splitting it per language.
 */
export function tRich(key: MessageKey, vars: Record<string, ReactNode>): ReactNode[] {
  const markers: Record<string, string> = {};
  for (const name of Object.keys(vars)) markers[name] = `{${name}}`;
  return t(key, markers)
    .split(/(\{\w+\})/g)
    .map((part, index) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1];
      if (name !== undefined && Object.prototype.hasOwnProperty.call(vars, name)) {
        return <Fragment key={index}>{vars[name]}</Fragment>;
      }
      return part;
    });
}
