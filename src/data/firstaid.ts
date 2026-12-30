import type { ConditionId } from '../types';
import type { MessageKey } from '../i18n';

export const FIRST_AID_KEY: Record<ConditionId, MessageKey> = {
  heart: 'firstAid.step.heart',
  stroke: 'firstAid.step.stroke',
  trauma: 'firstAid.step.trauma',
  burns: 'firstAid.step.burns',
  maternity: 'firstAid.step.maternity',
  child: 'firstAid.step.child',
  snakebite: 'firstAid.step.snakebite',
  breathing: 'firstAid.step.breathing',
  poisoning: 'firstAid.step.poisoning',
  dialysis: 'firstAid.step.dialysis',
  bleeding: 'firstAid.step.bleeding',
  general: 'firstAid.step.general',
};

export const FIRST_AID_SOURCES = [
  {
    label: 'ERC Guidelines 2025',
    url: 'https://www.erc.edu/guidelines',
  },
  {
    label: 'ILCOR Consensus 2025',
    url: 'https://www.ilcor.org/consensus-statements',
  },
];
