import test from 'node:test';
import assert from 'node:assert/strict';
import {extractApDatasheet} from '../src/ap-datasheet.js';

test('extracts explicit radio fields and keeps the source line', () => {
 const result=extractApDatasheet('Modelo: AP-FICTICIO-01\nFrequência central: 5180 MHz\nEIRP (5 GHz): 23,5 dBm');
 assert.deepEqual(result.name,[{value:'AP-FICTICIO-01',source:'Modelo: AP-FICTICIO-01'}]);
 assert.equal(result.frequency[0].value,5.18);
 assert.deepEqual(result.eirp,[{value:23.5,source:'EIRP (5 GHz): 23,5 dBm'}]);
});

test('does not substitute bands, sensitivity, TX, inequalities or mixed tables', () => {
 const result=extractApDatasheet('Band: 5 GHz\nCenter frequency: 5150–5850 MHz\nTX power: 20 dBm\nReceiver sensitivity: -90 dBm\nEIRP < 25 dBm\nEIRP / TX: 24 dBm\nEIRP: 20 dBm / 25 dBm');
 assert.deepEqual(result,{name:[],frequency:[],eirp:[]});
});

test('keeps regional EIRP alternatives for explicit selection', () => {
 const {eirp}=extractApDatasheet('EIRP (5 GHz, região A): 20 dBm\nEIRP (5 GHz, região B): 24 dBm');
 assert.deepEqual(eirp.map(item=>item.value),[20,24]);
});
