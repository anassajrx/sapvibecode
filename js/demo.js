/* A small synthetic iFlow package (no customer data) used by the "Load demo" button. */
(function () {
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ext = o => `<bpmn2:extensionElements>${Object.entries(o).map(([k, v]) => `<ifl:property><key>${k}</key><value>${x(v)}</value></ifl:property>`).join('')}</bpmn2:extensionElements>`;
  const step = (cname, ver, extra) => Object.assign({ cmdVariantUri: `ctype::FlowstepVariant/cname::${cname}/version::${ver}` }, extra);
  const row = (name, type, value) => `<row><cell id='Action'>Create</cell><cell id='Type'>${type}</cell><cell id='Value'>${value}</cell><cell id='Default'></cell><cell id='Name'>${name}</cell><cell id='Datatype'></cell></row>`;
  const route = (expr) => ext({ expressionType: expr, cmdVariantUri: 'ctype::FlowstepVariant/cname::GatewayRoute/version::1.0.0' });
  const adapter = (type, uri, extra) => ext(Object.assign({ ComponentType: type, cmdVariantUri: uri, direction: 'Receiver' }, extra));

  const shapes = {
    Participant_Sender: [-200, 50, 100, 140],
    Participant_S4: [250, -200, 100, 140],
    Participant_Target: [900, -200, 100, 140],
    Participant_Log: [300, 700, 100, 140],
    Participant_Process_1: [0, 0, 1460, 420],
    Participant_Process_2: [0, 480, 760, 170],
    StartEvent_1: [40, 104, 32, 32],
    CallActivity_SetProps: [110, 90, 100, 60],
    ServiceTask_GetOrders: [250, 90, 100, 60],
    CallActivity_Normalize: [390, 90, 100, 60],
    Gateway_HasOrders: [530, 100, 40, 40],
    CallActivity_Split: [620, 90, 100, 60],
    CallActivity_Map: [760, 90, 100, 60],
    ServiceTask_Post: [900, 90, 100, 60],
    CallActivity_Gather: [1040, 90, 100, 60],
    CallActivity_Response: [1180, 90, 100, 60],
    EndEvent_1: [1340, 104, 32, 32],
    CallActivity_LogEmpty: [620, 200, 100, 60],
    SubProcess_Exc: [110, 290, 560, 110],
    StartEvent_Err: [140, 329, 32, 32],
    CallActivity_BuildErr: [240, 315, 120, 60],
    CallActivity_ErrLog: [400, 315, 100, 60],
    EndEvent_Err: [560, 329, 32, 32],
    StartEvent_2: [60, 549, 32, 32],
    CallActivity_StoreRun: [150, 535, 100, 60],
    ServiceTask_SendLog: [300, 535, 100, 60],
    CallActivity_Format: [450, 535, 100, 60],
    EndEvent_2: [620, 549, 32, 32],
  };
  const c = id => { const s = shapes[id]; return [s[0] + s[2] / 2, s[1] + s[3] / 2]; };
  const straight = (a, b) => [c(a), c(b)];
  const edges = {
    MF_In: straight('Participant_Sender', 'StartEvent_1'),
    MF_S4: straight('ServiceTask_GetOrders', 'Participant_S4'),
    MF_Target: straight('ServiceTask_Post', 'Participant_Target'),
    MF_Log: straight('ServiceTask_SendLog', 'Participant_Log'),
    SF_1: straight('StartEvent_1', 'CallActivity_SetProps'),
    SF_2: straight('CallActivity_SetProps', 'ServiceTask_GetOrders'),
    SF_3: straight('ServiceTask_GetOrders', 'CallActivity_Normalize'),
    SF_4: straight('CallActivity_Normalize', 'Gateway_HasOrders'),
    SF_Yes: straight('Gateway_HasOrders', 'CallActivity_Split'),
    SF_No: [[550, 120], [550, 230], [620, 230]],
    SF_6: straight('CallActivity_Split', 'CallActivity_Map'),
    SF_7: straight('CallActivity_Map', 'ServiceTask_Post'),
    SF_8: straight('ServiceTask_Post', 'CallActivity_Gather'),
    SF_9: straight('CallActivity_Gather', 'CallActivity_Response'),
    SF_10: straight('CallActivity_Response', 'EndEvent_1'),
    SF_11: [[670, 230], [1356, 230], [1356, 120]],
    SF_E1: straight('StartEvent_Err', 'CallActivity_BuildErr'),
    SF_E2: straight('CallActivity_BuildErr', 'CallActivity_ErrLog'),
    SF_E3: straight('CallActivity_ErrLog', 'EndEvent_Err'),
    SF_L1: straight('StartEvent_2', 'CallActivity_StoreRun'),
    SF_L2: straight('CallActivity_StoreRun', 'ServiceTask_SendLog'),
    SF_L3: straight('ServiceTask_SendLog', 'CallActivity_Format'),
    SF_L4: straight('CallActivity_Format', 'EndEvent_2'),
  };
  const sf = (id, s, t, extra = '', name = '') => `<bpmn2:sequenceFlow id="${id}"${name ? ` name="${name}"` : ''} sourceRef="${s}" targetRef="${t}">${extra}</bpmn2:sequenceFlow>`;
  const script = (id, name, file) => `<bpmn2:callActivity id="${id}" name="${name}">${ext(step('GroovyScript', '1.1.2', { activityType: 'Script', subActivityType: 'GroovyScript', script: file, scriptFunction: '' }))}</bpmn2:callActivity>`;
  const ext_call = (id, name) => `<bpmn2:serviceTask id="${id}" name="${name}">${ext(step('ExternalCall', '1.0.4', { activityType: 'ExternalCall' }))}</bpmn2:serviceTask>`;

  const iflw = `<?xml version="1.0" encoding="UTF-8"?><bpmn2:definitions xmlns:bpmn2="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:ifl="http:///com.sap.ifl.model/Ifl.xsd" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" id="Definitions_1">
<bpmn2:collaboration id="Collaboration_1" name="Default Collaboration">${ext({ log: 'All events', cmdVariantUri: 'ctype::IFlowVariant/cname::IFlowConfiguration/version::1.2.4' })}
<bpmn2:participant id="Participant_Sender" ifl:type="EndpointSender" name="WebShop"/>
<bpmn2:participant id="Participant_S4" ifl:type="EndpointRecevier" name="S4HANA_Orders"/>
<bpmn2:participant id="Participant_Target" ifl:type="EndpointRecevier" name="Logistics_API"/>
<bpmn2:participant id="Participant_Log" ifl:type="EndpointRecevier" name="Central_Logging"/>
<bpmn2:participant id="Participant_Process_1" ifl:type="IntegrationProcess" name="Replicate Sales Orders" processRef="Process_1"/>
<bpmn2:participant id="Participant_Process_2" ifl:type="IntegrationProcess" name="Log Empty Run" processRef="Process_2"/>
<bpmn2:messageFlow id="MF_In" name="HTTPS" sourceRef="Participant_Sender" targetRef="StartEvent_1">${ext({ ComponentType: 'HTTPS', direction: 'Sender', urlPath: '/demo/orders', senderAuthType: 'RoleBased', cmdVariantUri: 'ctype::AdapterVariant/cname::sap:HTTPS/tp::HTTPS/mp::None/direction::Sender/version::1.5.0' })}</bpmn2:messageFlow>
<bpmn2:messageFlow id="MF_S4" name="OData" sourceRef="ServiceTask_GetOrders" targetRef="Participant_S4">${adapter('HCIOData', 'ctype::AdapterVariant/cname::sap:HCIOData/tp::HTTP/mp::OData V2/direction::Receiver/version::1.26.0', { address: '{{S4_URL}}/sap/opu/odata/sap/API_SALES_ORDER_SRV', resourcePath: 'A_SalesOrder', operation: 'Query(GET)', queryOptions: "$filter=OverallSDProcessStatus eq 'A'", authenticationMethod: 'Basic', alias: '{{S4_USER}}' })}</bpmn2:messageFlow>
<bpmn2:messageFlow id="MF_Target" name="LogisticsAPI" sourceRef="ServiceTask_Post" targetRef="Participant_Target">${adapter('HTTP', 'ctype::AdapterVariant/cname::sap:HTTP/tp::HTTP/mp::None/direction::Receiver/version::1.17.0', { httpAddressWithoutQuery: '{{LOGISTICS_URL}}/shipments', httpMethod: 'POST', authenticationMethod: 'OAuth2ClientCredentials', credentialName: 'LOGISTICS_OAUTH' })}</bpmn2:messageFlow>
<bpmn2:messageFlow id="MF_Log" name="ProcessDirect" sourceRef="ServiceTask_SendLog" targetRef="Participant_Log">${adapter('ProcessDirect', 'ctype::AdapterVariant/cname::ProcessDirect/vendor::SAP/tp::Not Applicable/mp::Not Applicable/direction::Receiver/version::1.1.1', { address: '/common/logging' })}</bpmn2:messageFlow>
</bpmn2:collaboration>
<bpmn2:process id="Process_1" name="Replicate Sales Orders">${ext({ cmdVariantUri: 'ctype::FlowElementVariant/cname::IntegrationProcess/version::1.2.1', transactionalHandling: 'Not Required' })}
<bpmn2:startEvent id="StartEvent_1" name="Start"><bpmn2:messageEventDefinition/></bpmn2:startEvent>
<bpmn2:callActivity id="CallActivity_SetProps" name="Set Properties">${ext(step('Enricher', '1.6.1', { activityType: 'Enricher', bodyType: 'constant', wrapContent: '', headerTable: row('Accept', 'constant', 'application/json'), propertyTable: row('dateFrom', 'expression', '${date:now-1d:yyyy-MM-dd}') + row('apiToken', 'constant', 'demo-secret-value') }))}</bpmn2:callActivity>
${ext_call('ServiceTask_GetOrders', 'Get Orders from S4')}
${script('CallActivity_Normalize', 'Normalize Orders', 'normalizeOrders.groovy')}
<bpmn2:exclusiveGateway default="SF_No" id="Gateway_HasOrders" name="Has Orders?">${ext(step('ExclusiveGateway', '1.1.2', { activityType: 'ExclusiveGateway', throwException: 'false' }))}</bpmn2:exclusiveGateway>
<bpmn2:callActivity id="CallActivity_Split" name="Split Orders">${ext(step('GeneralSplitter', '1.6.0', { activityType: 'Splitter', splitType: 'GeneralSplitter', exprType: 'XPath', splitExprValue: '//SalesOrder', ParallelProcessing: 'false' }))}</bpmn2:callActivity>
<bpmn2:callActivity id="CallActivity_Map" name="Map to Shipment">${ext(step('XSLTMapping', '1.2.0', { activityType: 'Mapping', subActivityType: 'XSLTMapping', mappinguri: 'dir://mapping/xslt/src/main/resources/mapping/OrderToShipment.xsl', mappingname: 'OrderToShipment' }))}</bpmn2:callActivity>
${ext_call('ServiceTask_Post', 'Post Shipment')}
<bpmn2:callActivity id="CallActivity_Gather" name="Gather Results">${ext(step('Gather', '1.2.0', { activityType: 'Gather', messageType: 'SameXMLFormat', aggregationAlgorithm: 'sap-identical-multi-mapping' }))}</bpmn2:callActivity>
<bpmn2:callActivity id="CallActivity_Response" name="Build Response">${ext(step('Enricher', '1.6.1', { activityType: 'Enricher', bodyType: 'expression', wrapContent: '{"status":"OK","processed":"${property.count}"}', headerTable: '', propertyTable: '' }))}</bpmn2:callActivity>
<bpmn2:callActivity id="CallActivity_LogEmpty" name="Log Empty Run">${ext(step('NonLoopingProcess', '1.0.4', { activityType: 'ProcessCallElement', subActivityType: 'NonLoopingProcess', processId: 'Process_2' }))}</bpmn2:callActivity>
<bpmn2:endEvent id="EndEvent_1" name="End">${ext(step('MessageEndEvent', '1.1.0', {}))}<bpmn2:messageEventDefinition/></bpmn2:endEvent>
<bpmn2:subProcess id="SubProcess_Exc" name="Exception Subprocess 1">${ext(step('ErrorEventSubProcessTemplate', '1.1.0', { activityType: 'ErrorEventSubProcessTemplate' }))}
<bpmn2:startEvent id="StartEvent_Err" name="Error Start"><bpmn2:errorEventDefinition>${ext({ cmdVariantUri: 'ctype::FlowstepVariant/cname::ErrorStartEvent', activityType: 'StartErrorEvent' })}</bpmn2:errorEventDefinition></bpmn2:startEvent>
${script('CallActivity_BuildErr', 'Build Error Payload', 'buildError.groovy')}
<bpmn2:callActivity id="CallActivity_ErrLog" name="Store Error">${ext(step('Variables', '1.2.0', { activityType: 'Variables', variable: '<row><cell>GV_LAST_ERROR</cell><cell>java.lang.String</cell><cell>expression</cell><cell>${exception.message}</cell><cell>global</cell></row>' }))}</bpmn2:callActivity>
<bpmn2:endEvent id="EndEvent_Err" name="End Error">${ext(step('MessageEndEvent', '1.1.0', {}))}<bpmn2:messageEventDefinition/></bpmn2:endEvent>
${sf('SF_E1', 'StartEvent_Err', 'CallActivity_BuildErr')}${sf('SF_E2', 'CallActivity_BuildErr', 'CallActivity_ErrLog')}${sf('SF_E3', 'CallActivity_ErrLog', 'EndEvent_Err')}
</bpmn2:subProcess>
${sf('SF_1', 'StartEvent_1', 'CallActivity_SetProps')}${sf('SF_2', 'CallActivity_SetProps', 'ServiceTask_GetOrders')}${sf('SF_3', 'ServiceTask_GetOrders', 'CallActivity_Normalize')}${sf('SF_4', 'CallActivity_Normalize', 'Gateway_HasOrders')}
${sf('SF_Yes', 'Gateway_HasOrders', 'CallActivity_Split', route('XML') + '<bpmn2:conditionExpression xsi:type="bpmn2:tFormalExpression">count(//SalesOrder) &gt; 0</bpmn2:conditionExpression>', 'Orders found')}
${sf('SF_No', 'Gateway_HasOrders', 'CallActivity_LogEmpty', route('XML'), 'No orders')}
${sf('SF_6', 'CallActivity_Split', 'CallActivity_Map')}${sf('SF_7', 'CallActivity_Map', 'ServiceTask_Post')}${sf('SF_8', 'ServiceTask_Post', 'CallActivity_Gather')}${sf('SF_9', 'CallActivity_Gather', 'CallActivity_Response')}${sf('SF_10', 'CallActivity_Response', 'EndEvent_1')}${sf('SF_11', 'CallActivity_LogEmpty', 'EndEvent_1')}
</bpmn2:process>
<bpmn2:process id="Process_2" name="Log Empty Run">${ext({ cmdVariantUri: 'ctype::FlowElementVariant/cname::LocalIntegrationProcess/version::1.1.3', processType: 'directCall' })}
<bpmn2:startEvent id="StartEvent_2" name="Start Log">${ext({ cmdVariantUri: 'ctype::FlowstepVariant/cname::StartEvent', activityType: 'StartEvent' })}</bpmn2:startEvent>
<bpmn2:callActivity id="CallActivity_StoreRun" name="Store Last Run">${ext(step('Variables', '1.2.0', { activityType: 'Variables', variable: '<row><cell>{{GV_LAST_RUN}}</cell><cell>java.lang.String</cell><cell>expression</cell><cell>${date:now:yyyy-MM-dd HH:mm}</cell><cell>global</cell></row>' }))}</bpmn2:callActivity>
${ext_call('ServiceTask_SendLog', 'Send Log')}
${script('CallActivity_Format', 'Format Log', 'formatLog.groovy')}
<bpmn2:endEvent id="EndEvent_2" name="End Log">${ext({ cmdVariantUri: 'ctype::FlowstepVariant/cname::EndEvent', activityType: 'EndEvent' })}</bpmn2:endEvent>
${sf('SF_L1', 'StartEvent_2', 'CallActivity_StoreRun')}${sf('SF_L2', 'CallActivity_StoreRun', 'ServiceTask_SendLog')}${sf('SF_L3', 'ServiceTask_SendLog', 'CallActivity_Format')}${sf('SF_L4', 'CallActivity_Format', 'EndEvent_2')}
</bpmn2:process>
<bpmndi:BPMNDiagram id="BPMNDiagram_1"><bpmndi:BPMNPlane bpmnElement="Collaboration_1" id="BPMNPlane_1">
${Object.entries(shapes).map(([id, s]) => `<bpmndi:BPMNShape bpmnElement="${id}" id="BPMNShape_${id}"><dc:Bounds height="${s[3]}.0" width="${s[2]}.0" x="${s[0]}.0" y="${s[1]}.0"/></bpmndi:BPMNShape>`).join('\n')}
${Object.entries(edges).map(([id, pts]) => `<bpmndi:BPMNEdge bpmnElement="${id}" id="BPMNEdge_${id}">${pts.map(p => `<di:waypoint x="${p[0]}" xsi:type="dc:Point" y="${p[1]}"/>`).join('')}</bpmndi:BPMNEdge>`).join('\n')}
</bpmndi:BPMNPlane></bpmndi:BPMNDiagram></bpmn2:definitions>`;

  const root = 'Demo_Replicate_Sales_Orders/';
  const files = {
    [root + 'src/main/resources/scenarioflows/integrationflow/Demo_Replicate_Sales_Orders.iflw']: iflw,
    [root + 'metainfo.prop']: 'description=Demo: replicate open sales orders from S/4HANA to a logistics API\n',
    [root + 'src/main/resources/parameters.prop']: 'S4_URL=https\\://s4.example.com\nS4_USER=S4_TECH_USER\nLOGISTICS_URL=https\\://logistics.example.com/api\nGV_LAST_RUN=GV_DEMO_LAST_RUN\n',
    [root + 'src/main/resources/script/normalizeOrders.groovy']:
`import com.sap.gateway.ip.core.customdev.util.Message
import groovy.xml.XmlUtil

def Message processData(Message message) {
    // Remove orders without items and count the rest
    def body = message.getBody(String)
    def root = new XmlSlurper().parseText(body)
    root.SalesOrder.findAll { it.Items.Item.size() == 0 }*.replaceNode {}
    def count = root.SalesOrder.size()
    message.setProperty("count", count.toString())
    message.setBody(XmlUtil.serialize(root))
    return message
}
`,
    [root + 'src/main/resources/script/buildError.groovy']:
`import com.sap.gateway.ip.core.customdev.util.Message

def Message processData(Message message) {
    def ex = message.getProperty("CamelExceptionCaught")
    def msg = ex ? ex.getMessage() : "Unknown error"
    message.setBody("{\\"status\\":\\"ERROR\\",\\"message\\":\\"" + msg.replace('"', "'") + "\\"}")
    message.setHeader("Content-Type", "application/json")
    return message
}
`,
    [root + 'src/main/resources/script/formatLog.groovy']:
`import com.sap.gateway.ip.core.customdev.util.Message

def Message processData(Message message) {
    def log = messageLogFactory.getMessageLog(message)
    log?.addAttachmentAsString("Run summary", "No open orders found", "text/plain")
    return message
}
`,
    [root + 'src/main/resources/script/unusedHelper.groovy']: '// Not referenced by any step: listed as an orphan\ndef helper() { return 42 }\n',
    [root + 'src/main/resources/mapping/OrderToShipment.xsl']:
`<xsl:stylesheet version="2.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:template match="/SalesOrder">
    <Shipment>
      <OrderId><xsl:value-of select="SalesOrderID"/></OrderId>
      <Customer><xsl:value-of select="SoldToParty"/></Customer>
    </Shipment>
  </xsl:template>
</xsl:stylesheet>
`,
  };
  const enc = new TextEncoder();
  window.DEMO_FILES = () => Object.fromEntries(Object.entries(files).map(([k, v]) => [k, enc.encode(v)]));
})();
