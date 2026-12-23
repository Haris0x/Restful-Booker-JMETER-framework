/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 100.0, "KoPercent": 0.0};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [0.93389662027833, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [0.994535519125683, 500, 1500, "GET booking"], "isController": false}, {"data": [0.9782608695652174, 500, 1500, "POST booking"], "isController": false}, {"data": [0.989010989010989, 500, 1500, "DELETE booking"], "isController": false}, {"data": [0.9560439560439561, 500, 1500, "04 Delete"], "isController": true}, {"data": [0.9592391304347826, 500, 1500, "POST auth"], "isController": false}, {"data": [0.9835164835164835, 500, 1500, "GET booking search"], "isController": false}, {"data": [0.9917582417582418, 500, 1500, "PUT booking"], "isController": false}, {"data": [0.5027322404371585, 500, 1500, "02 Create and view"], "isController": true}, {"data": [0.9917582417582418, 500, 1500, "03 Update"], "isController": true}, {"data": [0.9603174603174603, 500, 1500, "01 Sign in"], "isController": true}, {"data": [0.9664804469273743, 500, 1500, "GET deleted booking"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 1276, 0, 0.0, 238.96003134796254, 214, 796, 220.0, 224.0, 249.14999999999986, 673.0, 4.287245444801715, 3.5140657916620466, 1.2724872491407029], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["GET booking", 183, 0, 0.0, 225.68852459016392, 214, 666, 220.0, 224.0, 229.39999999999995, 663.48, 0.6274816384471372, 0.5731891004210642, 0.12255500750920649], "isController": false}, {"data": ["POST booking", 184, 0, 0.0, 241.64130434782615, 215, 684, 220.5, 226.5, 353.25, 667.8500000000001, 0.6236971001474501, 0.5878342520719285, 0.2723709493585072], "isController": false}, {"data": ["DELETE booking", 182, 0, 0.0, 231.57142857142856, 215, 796, 220.0, 223.0, 228.85, 783.5499999999998, 0.6418892705739618, 0.4690935937158335, 0.1585917826711058], "isController": false}, {"data": ["04 Delete", 182, 0, 0.0, 478.24725274725284, 219, 1019, 441.0, 484.6000000000005, 886.0, 1004.8899999999998, 0.6396288746749139, 0.9294023632441836, 0.2999461576140437], "isController": true}, {"data": ["POST auth", 184, 0, 0.0, 257.625, 215, 677, 221.0, 247.0, 664.25, 674.45, 0.623287230402867, 0.46956933477637874, 0.16251727589606008], "isController": false}, {"data": ["GET booking search", 182, 0, 0.0, 236.15384615384622, 215, 775, 220.0, 225.0, 235.0, 685.3599999999986, 0.6371656630723989, 0.4758844721502591, 0.15261096791415768], "isController": false}, {"data": ["PUT booking", 182, 0, 0.0, 229.26373626373623, 216, 789, 220.5, 224.0, 230.54999999999998, 696.8699999999986, 0.6396356185663024, 0.5844232527316308, 0.301246657947824], "isController": false}, {"data": ["02 Create and view", 183, 0, 0.0, 702.31693989071, 451, 1217, 664.0, 764.1999999999999, 1100.1999999999998, 1144.7599999999998, 0.6270322870231728, 1.629540442940062, 0.5456651842464134], "isController": true}, {"data": ["03 Update", 182, 0, 0.0, 229.26373626373623, 216, 789, 220.5, 224.0, 230.54999999999998, 696.8699999999986, 0.6371812780736119, 0.5821807671470034, 0.30009074691124626], "isController": true}, {"data": ["01 Sign in", 189, 0, 0.0, 250.80952380952382, 0, 677, 220.0, 241.0, 663.5, 674.3, 0.6308179606222736, 0.4626702415799153, 0.16012950959744468], "isController": true}, {"data": ["GET deleted booking", 179, 0, 0.0, 250.81005586592175, 215, 682, 220.0, 234.0, 659.0, 680.4, 0.6334803196421367, 0.4651879173803643, 0.14290425179427108], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": []}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 1276, 0, "", "", "", "", "", "", "", "", "", ""], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
