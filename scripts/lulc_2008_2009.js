// Kathmandu Valley | 2008_2009 | Google Earth Engine Code Editor
// Import boundary, Water, Barren, BuiltUp and Vegetation as FeatureCollections.
// Each sample needs a numeric class property (0, 1, 2 or 3). See README.
var legacy = false; // true reproduces the earlier mask and predictor choices
var roi = boundary.geometry();
var name = 'lulc_2008_2009' + (legacy ? '_legacy' : '_revised');
var palette = ['blue', 'grey', 'red', 'green'];
var labels = ['Water', 'Barren', 'Built-up', 'Vegetation'];
var optical = ['B1', 'B2', 'B3', 'B4', 'B5', 'B7']; // blue, green, red, NIR, SWIR1, SWIR2
var original = ['B2', 'B3', 'B4', 'B5', 'B6', 'B7'];
var indexBands = legacy ? ['B1', 'B2', 'B3', 'B4', 'B5'] : optical;
var blue = indexBands[0], green = indexBands[1], red = indexBands[2];
var nir = indexBands[3], swir = indexBands[4];

// Collection 2 flags for cloud and snow. Revised mode also excludes shadow.
var flags = (1 << 3) | (1 << 5);
if (!legacy) flags |= (1 << 4);
var scenes = ee.ImageCollection('LANDSAT/LT05/C02/T1_TOA')
  .filterBounds(roi).filterDate('2008-12-01', '2009-02-01')
  .map(function (image) {
    return image.updateMask(image.select('QA_PIXEL').bitwiseAnd(flags).eq(0));
  });
print('Scene count', scenes.size());
var composite = scenes.median().clip(roi);
Map.centerObject(roi, 10);
Map.addLayer(roi, {}, 'Boundary', false);
Map.addLayer(composite, {bands: optical.slice(1, 4).reverse(), min: 0, max: 0.3}, 'False colour', false);
Map.addLayer(composite, {bands: optical.slice(0, 3).reverse(), min: 0, max: 0.3}, 'True colour');

function difference(first, second, label) {
  return composite.normalizedDifference([first, second]).rename(label);
}
var evi = composite.expression('2.5 * (N - R) / (N + 6 * R - 7.5 * B + 1)', {
  N: composite.select(nir), R: composite.select(red), B: composite.select(blue)
}).rename('EVI');
var input = composite.select(legacy ? original : optical)
  .addBands(difference(nir, red, 'NDVI'))
  .addBands(difference(swir, nir, 'NDBI'))
  .addBands(difference(green, nir, 'NDWI'))
  .addBands(difference(green, swir, 'MNDWI'))
  .addBands(evi);

var samples = input.sampleRegions({
  collection: Vegetation.merge(BuiltUp).merge(Water).merge(Barren),
  properties: ['class'], scale: 30
}).randomColumn('random', 0);
var train = samples.filter(ee.Filter.lt('random', 0.7));
var test = samples.filter(ee.Filter.gte('random', 0.7));
print('Training counts', train.aggregate_histogram('class'));
print('Test counts', test.aggregate_histogram('class'));
var model = ee.Classifier.libsvm().train(train, 'class', input.bandNames());
var classified = input.classify(model).toByte();
Map.addLayer(classified, {min: 0, max: 3, palette: palette}, name);

var matrix = test.classify(model).errorMatrix('class', 'classification', [0, 1, 2, 3]);
print('Confusion matrix (rows = reference, columns = prediction)', matrix);
print('Overall accuracy', matrix.accuracy());
print('Kappa', matrix.kappa());
print('Producer accuracy', matrix.producersAccuracy());
print('User accuracy', matrix.consumersAccuracy());

labels.forEach(function (label, id) {
  var area = classified.eq(id).multiply(ee.Image.pixelArea()).divide(1e6)
    .rename('km2').reduceRegion({
      reducer: ee.Reducer.sum(), geometry: roi, scale: 30, maxPixels: 1e9
    });
  print(label + ' (km²)', area.get('km2'));
});
Export.image.toDrive({
  image: classified, description: name, folder: 'classification',
  region: roi, scale: 30, maxPixels: 1e9, fileFormat: 'GeoTIFF'
});
