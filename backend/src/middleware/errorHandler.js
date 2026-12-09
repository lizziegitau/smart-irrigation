// Express error-handling middleware. Express knows this is an error handler because it has exactly 4 parameters (err, req, res, next). 
// It must be registered LAST in index.js.
// Every error response has the same shape: { error: "message" }.

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500;
  let message = 'Internal server error';

  if (err.type === 'entity.parse.failed') {
    // express.json() could not parse the request body.
    // Checked FIRST because this error also has err.status = 400 with a technical message.
    status = 400;
    message = 'Request body is not valid JSON';
  } else if (err.status) {
    // Errors created with badRequest() / notFound() from utils/httpError.js
    status = err.status;
    message = err.message;
  } else if (err.name === 'ValidationError') {
    // Mongoose schema validation failed (e.g. soilMoisture above 100).
    // err.errors has one entry per invalid field; join all their messages.
    status = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  } else if (err.name === 'CastError') {
    // A Mongoose query got a value it can't convert, e.g. findById('abc') (not a valid ObjectId)
    status = 400;
    message = 'Invalid value for ' + err.path;
  } else {
    // An unexpected bug: log the full details for us, but don't leak them to the client
    console.error(err);
  }

  res.status(status).json({ error: message });
}

module.exports = errorHandler;