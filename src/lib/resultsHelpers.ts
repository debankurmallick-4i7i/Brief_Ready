import { computeBriefAskId, decodeClarifyLink } from '../../shared/clarifyLink';
import { applyAnswer, buildView, mergeClarifyReply } from '../../shared/pipeline';
import { evaluateRealityCheck, formatRealityCheckForBrief } from '../../shared/realityCheck';
import { findChangedEditedSections, mergeBriefSections } from '../../shared/render';
import { localQuestionOptions, questionKey } from '../../shared/questionBank';

export const resultsHelpers = {
  applyAnswer,
  buildView,
  computeBriefAskId,
  decodeClarifyLink,
  mergeClarifyReply,
  evaluateRealityCheck,
  formatRealityCheckForBrief,
  findChangedEditedSections,
  mergeBriefSections,
  localQuestionOptions,
  questionKey,
};

export type ResultsHelpers = typeof resultsHelpers;
