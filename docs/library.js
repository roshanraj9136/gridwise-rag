export const library = [
  {id:'energy', name:'June energy report', icon:'chart', sections:[
    ['Overnight demand spike', 'On 12 June, overnight electricity demand at Lakeview Campus jumped from a normal 42 kW to 68 kW. The 26 kW spike lasted six hours, adding 156 kWh. The east wing cooling meter accounted for the entire increase.'],
    ['Monthly consumption', 'In June, Lakeview Campus consumed 24,000 kWh of electricity, down from 25,000 kWh in May. The 4% reduction came primarily from a shorter cooling schedule on weekdays.'],
    ['Grid imports', 'The campus purchased 19,200 kWh from the grid in June. Rooftop solar supplied the remaining 4,800 kWh of the 24,000 kWh total. The site recorded no electricity exports.'],
    ['Peak demand', 'The monthly peak demand reached 184 kW at 3 pm on 18 June. The campus stayed below the 200 kW contractual demand limit. A simultaneous restart of two chillers drove the peak.'],
    ['Consumption breakdown', 'Cooling used 12,000 kWh, lighting used 4,800 kWh and plug loads used 7,200 kWh in June. HVAC cooling was the largest energy consumer at 50% of total electricity use.']
  ]},
  {id:'log', name:'Maintenance log', icon:'clipboard', sections:[
    ['Cause of the overnight spike', 'On 12 June a manual override kept the east wing chiller running after hours. This caused the overnight power spike from 42 kW to 68 kW.'],
    ['Fix and verification', 'On 13 June the technician cleared the chiller override and restored the automatic schedule. Overnight demand returned to 42 kW. The team added a two-hour expiry to manual overrides to prevent another spike.'],
    ['Lighting repair', 'On 17 June the facilities team replaced a faulty occupancy sensor in the west stairwell. The lights now switch off ten minutes after the last occupant leaves.'],
    ['Meter inspection', 'A calibration check on 20 June found the main electricity meter within 0.5% of the reference meter. No adjustment was needed.']
  ]},
  {id:'solar', name:'Solar performance', icon:'sun', sections:[
    ['June solar savings', 'Rooftop solar saved ₹38,400 in June. All 4,800 kWh of generation was consumed on site, avoiding grid purchases at ₹8 per kWh. The savings exclude fixed charges and maintenance costs.'],
    ['Solar contribution', 'Solar supplied 20% of the campus electricity in June. The rooftop array generated 4,800 kWh against total consumption of 24,000 kWh. It produced 4,500 kWh in May.'],
    ['System capacity', 'The rooftop solar array has a capacity of 40 kWp. It consists of 80 panels rated at 500 W each. The system uses no battery storage.'],
    ['Panel cleaning', 'The maintenance team cleaned the rooftop panels on 8 June. The next cleaning is scheduled for 8 July. Performance checks use daily generation readings from the inverter.']
  ]},
  {id:'hvac', name:'HVAC handbook', icon:'fan', sections:[
    ['HVAC operating hours', 'The normal HVAC schedule runs from 8 am to 6 pm Monday through Friday. Office cooling is off on weekends and public holidays. The server room has a separate cooling system that runs continuously.'],
    ['Cooling setpoints', 'The occupied office cooling setpoint is 24 °C. The building management system uses a 1 °C deadband. Scheduled cooling stops at the end of office hours.'],
    ['After-hours rules', 'After-hours cooling requires approval from the facilities lead. Operators must record the reason for each manual override in the maintenance log. Overrides expire automatically after two hours.'],
    ['Demand alerts', 'An overnight alert triggers when electricity demand stays above 50 kW for 30 minutes between 10 pm and 6 am. The duty engineer checks the chiller schedule and open overrides first.']
  ]}
]