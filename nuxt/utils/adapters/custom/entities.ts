import { entitiesOf, entityIndex } from '../../entities';
import type { EntityRecognizer } from '../../ports/entities';

export const customEntityRecognizer: EntityRecognizer = {
  recognize: (text, known) => entitiesOf(text, known),
  index: (texts, options) => entityIndex(texts, options),
};
