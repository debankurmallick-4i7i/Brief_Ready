import { applyAnswer, buildView } from '../../shared/pipeline';
import { findChangedEditedSections, mergeBriefSections } from '../../shared/render';
import { localQuestionOptions, questionKey } from '../../shared/questionBank';

export const resultsHelpers = {
  applyAnswer,
  buildView,
  findChangedEditedSections,
  mergeBriefSections,
  localQuestionOptions,
  questionKey,
};

export type ResultsHelpers = typeof resultsHelpers;
