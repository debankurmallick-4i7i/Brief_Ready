import { applyAnswer, buildView } from '../../shared/pipeline';
import { evaluateRealityCheck, formatRealityCheckForBrief } from '../../shared/realityCheck';
import { findChangedEditedSections, mergeBriefSections } from '../../shared/render';
import { localQuestionOptions, questionKey } from '../../shared/questionBank';

export const resultsHelpers = {
  applyAnswer,
  buildView,
  evaluateRealityCheck,
  formatRealityCheckForBrief,
  findChangedEditedSections,
  mergeBriefSections,
  localQuestionOptions,
  questionKey,
};

export type ResultsHelpers = typeof resultsHelpers;
