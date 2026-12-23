import {meterDoc} from './energy.js'

export const library = [
  {id:'energy', name:'June energy report', icon:'chart', sections:[
    ['Overnight demand spike', 'On 12 June, overnight electricity demand at Lakeview Campus jumped from a normal 42 kW to 68 kW. The 26 kW spike lasted six hours, adding 156 kWh. The east wing cooling meter accounted for the entire increase.'],
    ['Monthly consumption', 'In June, Lakeview Campus consumed 24,000 kWh of electricity, down from 25,000 kWh in May. The 4% reduction came primarily from a shorter cooling schedule on weekdays.'],
    ['Grid imports', 'The campus purchased 19,200 kWh from the grid in June. Rooftop solar supplied the remaining 4,800 kWh of the 24,000 kWh total. The site recorded no electricity exports.'],
    ['Peak demand', 'The monthly peak demand reached 184 kW at 3 pm on 18 June. The campus stayed below the 200 kW contractual demand limit. A simultaneous restart of two chillers drove the peak.'],
    ['Consumption breakdown', 'Cooling used 12,000 kWh, lighting used 4,800 kWh and plug loads used 7,200 kWh in June. HVAC cooling was the largest energy consumer at 50% of total electricity use.'],
    ['About Lakeview Campus', 'Lakeview Campus is a fictional office site with rooftop solar, chiller-based cooling and a dedicated server room. Its sample meter readings, maintenance records and operating schedules show how teams can investigate changes in energy use.']
  ]},
  {id:'log', name:'Maintenance log', icon:'clipboard', sections:[
    ['Cause of the overnight spike', 'On 12 June a manual override kept the east wing chiller running after hours. This caused the overnight power spike from 42 kW to 68 kW.'],
    ['Fix and verification', 'On 13 June the technician cleared the chiller override and restored the automatic schedule. Overnight demand returned to 42 kW. The team added a two-hour expiry to manual overrides to prevent another spike.'],
    ['Lighting repair', 'On 17 June the facilities team replaced a faulty occupancy sensor in the west stairwell. The lights now switch off ten minutes after the last occupant leaves.'],
    ['Meter inspection', 'The team inspected the main electricity meter on 20 June. A calibration check found it within 0.5% of the reference meter. No adjustment was needed.']
  ]},
  {id:'solar', name:'Solar performance', icon:'sun', sections:[
    ['June solar savings', 'Rooftop solar saved ₹38,400 in June. All 4,800 kWh of generation was consumed on site, avoiding grid purchases at ₹8 per kWh. The savings exclude fixed charges and maintenance costs.'],
    ['Solar contribution', 'Solar supplied 20% of the campus electricity in June. The rooftop array generated 4,800 kWh against total consumption of 24,000 kWh. It produced 4,500 kWh in May.'],
    ['System capacity', 'The rooftop solar array has a capacity of 40 kWp. It consists of 80 panels rated at 500 W each. The system uses no battery storage.'],
    ['Panel cleaning', 'The maintenance team cleaned the rooftop panels on 8 June. The next cleaning is scheduled for 8 July. Performance checks use daily generation readings from the inverter.']
  ]},
  {id:'hvac', name:'HVAC handbook', icon:'fan', sections:[
    ['HVAC schedule and operating hours', 'The normal HVAC schedule runs from 8 am to 6 pm Monday through Friday. Office cooling is off on weekends and public holidays. The server room has a separate cooling system that runs continuously.'],
    ['Cooling setpoints', 'The occupied office cooling setpoint is 24 °C. The building management system uses a 1 °C deadband. Scheduled cooling stops at the end of office hours.'],
    ['After-hours rules', 'After-hours cooling requires approval from the facilities lead. Operators must record the reason for each manual override in the maintenance log. Overrides expire automatically after two hours.'],
    ['Demand alerts', 'An overnight alert triggers when electricity demand stays above 50 kW for 30 minutes between 10 pm and 6 am. The duty engineer checks the chiller schedule and open overrides first.']
  ]},
  meterDoc,
  {id:'guide', name:'Energy saving guide', icon:'bolt', sections:[
    ['How to save money and reduce electricity bills', 'To save energy, start with cooling, the campus’s largest load. Check the chiller schedule for after-hours operation, repair lights that stay on in empty rooms and switch off unused office equipment. Compare weekly meter readings at similar occupancy to verify any savings.'],
    ['Reduce cooling and AC use', 'To reduce air conditioning use, match office cooling hours to occupancy, check for forgotten overrides and review the occupied temperature setting. Compare cooling meter readings before and after each change. Keep the separate server room schedule intact.'],
    ['Lighting energy savings', 'Use daylight where possible and check occupancy sensors in corridors, meeting rooms and stairwells. Track overnight lighting consumption after each repair.'],
    ['Reduce plug loads', 'Plug loads include computers, monitors, printers and other office equipment. Enable sleep mode on idle workstations and turn off shared displays after meetings. Exclude equipment that needs continuous power.'],
    ['High electricity bill investigation', 'For a high bill, compare billing days, grid units, the tariff and fixed charges with the previous statement. If grid purchases rose, check whether solar generation fell or overnight usage increased. Review the maintenance log before attributing the change to equipment.'],
    ['Demand management', 'To lower peak demand, stagger chiller restarts and shift flexible loads away from the busiest interval. Check the maximum kW recorded after the change. A lower peak does not necessarily reduce total kWh.'],
    ['What is HVAC?', 'HVAC stands for heating, ventilation and air conditioning. The campus system uses chillers to cool occupied offices. A building management system controls its schedule, temperature settings and overrides.'],
    ['Difference between kW and kWh', 'A kilowatt (kW) measures power at a point in time. A kilowatt-hour (kWh) measures energy used over time. A 2 kW appliance running for 3 hours uses 6 kWh. One electricity unit equals 1 kWh.'],
    ['What is kWh?', 'A kilowatt-hour (kWh) is a unit of energy. One kWh is the energy a 1 kW appliance uses in one hour. Electricity bills usually show energy use in kWh.'],
    ['What is kW?', 'A kilowatt (kW) is a unit of power equal to 1,000 watts. Demand readings in kW show how quickly equipment draws energy.'],
    ['Calculate an electricity bill', 'Multiply grid imports in kWh by the energy rate to estimate the variable charge. The sample campus pays ₹8 per kWh. Add the fixed charges, demand fees and taxes from a real statement separately.'],
    ['How solar reduces grid imports', 'Rooftop panels supply electricity to the campus before power is bought from the grid. Each kWh used on site avoids a grid purchase. Solar savings depend on the rate and how much generation is consumed on site.'],
    ['What is a baseload?', 'Baseload is the steady electricity demand that remains when most activity has stopped. The campus normally draws 42 kW overnight. Compare the same hours on similar days to identify unusual loads.'],
    ['What is solar?', 'Solar panels convert sunlight into electricity. The campus uses the power directly, which reduces its grid purchases. The highest possible output of a panel under standard conditions is measured in peak watts.'],
    ['Energy audit checklist', 'For an energy audit, collect bills and interval meter readings, identify the largest loads, compare occupied and unoccupied hours, then investigate unusual changes with maintenance records. Assign each proposed fix an owner and a date for checking the result.']
  ]}
]
