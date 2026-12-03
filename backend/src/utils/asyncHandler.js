// Передаёт ошибки async-обработчиков в общий error handler Express.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
