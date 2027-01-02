import { defineEventHandler, setResponseStatus } from 'h3';
import { askApi, closeSession, guard, sessionOf } from '../../utils/studio';

export default defineEventHandler(async (event) => {
  guard(event);
  const session = sessionOf(event);
  if (session !== undefined) await askApi('DELETE', 'sessions', { session });
  closeSession(event);
  setResponseStatus(event, 204);

  return null;
});
