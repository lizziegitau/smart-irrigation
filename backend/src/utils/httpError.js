// Helpers that create an Error carrying an HTTP status code.
// Usage in a route:  throw badRequest('hours must be a whole number between 1 and 168');
// The errorHandler middleware reads err.status and err.message to build the response.

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function notFound(message) {
  const err = new Error(message);
  err.status = 404;
  return err;
}

module.exports = { badRequest, notFound };