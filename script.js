// ---------- neighbourhood data per borough (curated subset) ----------
const neighbourhoodsByBorough = {
  "Manhattan": ["Harlem","Upper West Side","Upper East Side","Midtown","Chelsea","East Village","West Village","Hell's Kitchen","Financial District","Washington Heights"],
  "Brooklyn": ["Williamsburg","Bushwick","Park Slope","Bedford-Stuyvesant","Greenpoint","Crown Heights","DUMBO","Sunset Park","Flatbush","Fort Greene"],
  "Queens": ["Astoria","Long Island City","Flushing","Jackson Heights","Forest Hills","Ridgewood","Sunnyside","Jamaica","Elmhurst","Rockaway Beach"],
  "Bronx": ["Riverdale","Mott Haven","Fordham","Concourse","Pelham Bay","Kingsbridge","Morris Park","Woodlawn"],
  "Staten Island": ["St. George","Tottenville","New Dorp","Great Kills","Stapleton","Port Richmond"]
};

const neighbourhoodInput = document.getElementById('neighbourhood');
const neighbourhoodList = document.getElementById('neighbourhood-list');

function populateNeighbourhoods(borough){
  neighbourhoodList.innerHTML = '';
  (neighbourhoodsByBorough[borough] || []).forEach(n=>{
    const o = document.createElement('option');
    o.value = n;
    neighbourhoodList.appendChild(o);
  });
}

// ---------- segmented controls ----------
const state = { neighbourhood_group: 'Manhattan' };

document.querySelectorAll('.segmented').forEach(group=>{
  const key = group.dataset.group;
  group.querySelectorAll('.seg-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      group.querySelectorAll('.seg-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      state[key] = btn.dataset.value;
      if(key === 'neighbourhood_group'){
        populateNeighbourhoods(btn.dataset.value);
        neighbourhoodInput.value = '';
        neighbourhoodInput.placeholder = `e.g. ${neighbourhoodsByBorough[btn.dataset.value][0]}`;
      }
    });
  });
});
populateNeighbourhoods('Manhattan');

// ---------- availability slider ----------
const availEl = document.getElementById('availability');
const availOut = document.getElementById('availability-val');
availEl.addEventListener('input', ()=>{ availOut.textContent = availEl.value; });

// ---------- site plan pin ----------
const latEl = document.getElementById('lat');
const lngEl = document.getElementById('lng');
const pin = document.getElementById('pin');
const planCaption = document.getElementById('plan-caption');

// rough NYC bounding box for visual placement only (not precise cartography)
const BOUNDS = { latMin: 40.49, latMax: 40.92, lngMin: -74.26, lngMax: -73.68 };
const MAP = { x0: 40, x1: 235, y0: 20, y1: 210 };

function clamp(v,a,b){ return Math.min(Math.max(v,a),b); }

function updatePin(){
  const lat = parseFloat(latEl.value);
  const lng = parseFloat(lngEl.value);
  if(isNaN(lat) || isNaN(lng)) return;

  const latRatio = clamp((lat - BOUNDS.latMin) / (BOUNDS.latMax - BOUNDS.latMin), 0, 1);
  const lngRatio = clamp((lng - BOUNDS.lngMin) / (BOUNDS.lngMax - BOUNDS.lngMin), 0, 1);

  const x = MAP.x0 + lngRatio * (MAP.x1 - MAP.x0);
  const y = MAP.y1 - latRatio * (MAP.y1 - MAP.y0); // higher lat = further north = smaller y

  pin.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
  planCaption.textContent = `${lat.toFixed(4)}\u00B0N, ${lng.toFixed(4)}\u00B0W`;
}
[latEl, lngEl].forEach(el => el.addEventListener('input', updatePin));
updatePin();

// ---------- submit ----------
const form = document.getElementById('predict-form');
const submitBtn = document.getElementById('submit-btn');
const submitLabel = document.getElementById('submit-label');
const errorMsg = document.getElementById('error-msg');

const resultEmpty = document.getElementById('result-empty');
const predictionHeadline = document.getElementById('prediction-headline');
const typeName = document.getElementById('type-name');
const barsEl = document.getElementById('bars');

form.addEventListener('submit', async (e)=>{
  e.preventDefault();
  errorMsg.style.display = 'none';
  submitBtn.disabled = true;
  submitLabel.textContent = 'Reading site plan…';

  const payload = {
    latitude: parseFloat(latEl.value),
    longitude: parseFloat(lngEl.value),
    price: parseFloat(document.getElementById('price').value),
    minimum_nights: parseInt(document.getElementById('min-nights').value, 10),
    number_of_reviews: parseInt(document.getElementById('num-reviews').value, 10),
    reviews_per_month: parseFloat(document.getElementById('reviews-month').value),
    calculated_host_listings_count: parseInt(document.getElementById('host-listings').value, 10),
    availability_365: parseInt(availEl.value, 10),
    neighbourhood_group: state.neighbourhood_group,
    neighbourhood: neighbourhoodInput.value.trim() || (neighbourhoodsByBorough[state.neighbourhood_group][0])
  };

  const apiUrl = 'https://nyc-airbnb-room-type-classification-rsit.onrender.com/predict';
  const classOrderRaw = document.getElementById('class-order').value.trim();
  const classLabels = classOrderRaw.split(',').map(s => s.trim()).filter(Boolean);

  try{
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if(!res.ok) throw new Error(`Server responded ${res.status}`);
    const data = await res.json();

    const predictedType = data.Predicted_room_type;
    const probs = data.Probability || [];

    resultEmpty.style.display = 'none';
    predictionHeadline.style.display = 'block';
    typeName.textContent = predictedType;

    barsEl.innerHTML = '';
    const labels = (probs.length === classLabels.length) ? classLabels : probs.map((_,i)=>`Class ${i+1}`);
    const maxIdx = probs.indexOf(Math.max(...probs));

    probs.forEach((p, i)=>{
      const pct = (p * 100).toFixed(1);
      const row = document.createElement('div');
      row.className = 'bar-row' + (i === maxIdx ? ' top' : '');
      row.innerHTML = `
        <div class="bar-label-row"><span>${labels[i]}</span><span class="pct">${pct}%</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:0%"></div></div>
      `;
      barsEl.appendChild(row);
      requestAnimationFrame(()=>{
        row.querySelector('.bar-fill').style.width = pct + '%';
      });
    });

  }catch(err){
    console.error(err);
    errorMsg.style.display = 'inline';
  }finally{
    submitBtn.disabled = false;
    submitLabel.textContent = 'Predict room type';
  }
});
