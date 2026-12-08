const parcelEvents = require('../events/parcelEvents');

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function handleParcelBooked(payload) {
  try {
    const { trackingId, destinationCity, customerEmail } = payload || {};

    if (!trackingId || !destinationCity || !customerEmail) {
      throw new Error('Missing required parcel-booked notification fields.');
    }

    console.log(`[NOTIFY] start ${new Date().toISOString()} trackingId=${trackingId}`);
    await delay(2000);
    console.log(`[NOTIFY] done ${new Date().toISOString()} trackingId=${trackingId}`);
  } catch (error) {
    console.error(
      `[NOTIFY] error ${new Date().toISOString()} message=${error.message}`
    );
  }
}

// Register the listener exactly once when this module is first required
if (parcelEvents.listenerCount('parcel-booked') === 0) {
  parcelEvents.on('parcel-booked', handleParcelBooked);
}

module.exports = {
  handleParcelBooked,
};
