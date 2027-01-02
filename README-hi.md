# dsh-phocinae

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**DeepSeek Harness के लिए स्थानीय, गैर-जेनरेटिव निर्णय परत और निष्पादन-पूर्व सुरक्षा गेट — कैलिब्रेटेड आत्मविश्वास के साथ `phocinae-server` (`Phocinae-Largha-150M-v1`) द्वारा संचालित।**

![DeepSeek Harness वेब UI में पंजीकृत dsh-phocinae](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (`0.4.1-alpha.1` PTC डिफ़ॉल्ट मोड के अनुरूप) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm कुल डाउनलोड: **5,487** (2026-10-08 से 2026-12-21, [आधिकारिक API](https://api.npmjs.org/downloads/point/2026-10-08:2026-12-21/dsh-phocinae); npm आधिकारिक गणना, CI/मिरर/बॉट सहित)
<!-- /automd:npm-downloads -->

## अवलोकन

`dsh-phocinae` DeepSeek Harness (DSH) में एक तेज़, स्थानीय, गैर-जेनरेटिव निर्णय परत जोड़ता है, जो स्वतंत्र `phocinae-server` रनटाइम और [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1) मॉडल पर आधारित है। जेनरेटिव LLM से मुक्त निर्णय लेने के बजाय, यह कैलिब्रेटेड आत्मविश्वास स्कोर के साथ संरचित हां/नहीं, एकल-विकल्प, या 2–10 रेटिंग परिणाम देता है।

यह प्लगइन एजेंट-कॉल करने योग्य टूल (`phocinae_ask` और `phocinae_gate`) प्रदान करता है और एक स्वचालित `tools/pre-execute` गेट जोड़ता है जो जोखिम निर्णयों को `allow`, `ask`, या `deny` में मैप करता है—कम आत्मविश्वास वाली कॉल को एस्केलेट करता है और स्थानीय सर्वर अनुपलब्ध होने पर `ask` पर लौटता है।

## त्वरित शुरुआत

1. `Phocinae-Largha-150M-v1` के साथ स्थानीय रूप से `phocinae-server` प्रारंभ करें (डिफ़ॉल्ट रूप से `http://127.0.0.1:8155/v1/systemone` पर सुनता है)।
2. अपने DeepSeek Harness वर्कस्पेस में प्लगइन इंस्टॉल करें:

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. `cordis.patch.yml` में डिफ़ॉल्ट मानों की पुष्टि या ओवरराइड करें (पूर्ण उदाहरणों के लिए [docs/configuration.md](docs/configuration.md) देखें):

```yaml
plugins:
  perrylink-phocinae:
    endpoint: http://127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. प्रोफ़ाइल पुनरारंभ करने के बाद `phocinae_ask` से एक त्वरित रीड-ओनली जांच चलाएं।

### DSH Desktop Market से इंस्टॉल करें

सभी PerryLink प्लगइन DSH Desktop Market में **Market → Sources → Add Source** के माध्यम से `catalog-source.json` जोड़कर ब्राउज़ किए जा सकते हैं।

## मुख्य क्षमताएं

- **बैच संरचित निर्णय (`phocinae_ask`)**: कैलिब्रेटेड आत्मविश्वास स्कोर के साथ हां/नहीं, एकल-विकल्प और 2–10 रेटिंग प्रश्नों का मूल्यांकन करता है, और विकल्प-क्रम पक्षपात कम करने के लिए वैकल्पिक `permuteChoice` प्रदान करता है।
- **स्वचालित `tools/pre-execute` गेट**: डिफ़ॉल्ट `harm` मोड (0.97 विनाशकारी रिकॉल) का उपयोग करके निष्पादन से पहले टूल कॉल की जांच करता है और परिणामों को `allow`, `ask`, या `deny` में मैप करता है।
- **कॉन्फ़िगर करने योग्य गेट मोड और फेल-क्लोज्ड डिफ़ॉल्ट**: `harm`, `tri-state`, `noul` और `off` का समर्थन करता है; डिफ़ॉल्ट `failMode: closed` के अंतर्गत सर्वर टाइमआउट या अनुपलब्धता पर चुपचाप अनुमति देने के बजाय `ask` पर लौटता है।
- **आत्मविश्वास-आधारित एस्केलेशन**: जब आत्मविश्वास `escalateAt` (`0.6`) या `gate.minConfidence` (`0.45`) से नीचे गिरता है, तो `escalate` चिह्नित करता है।
- **अंतर्निहित ऑडिट ट्रेल**: सीमा समायोजन के लिए निर्णय, आत्मविश्वास स्कोर और लागू नियमों को रिकॉर्ड करने हेतु डिफ़ॉल्ट रूप से `gate.audit: true` सक्षम रहता है।

## कार्यप्रणाली

![dsh-phocinae निर्णय और निष्पादन-पूर्व गेट प्रवाह](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **इंटरसेप्ट या इनवोक**: या तो एजेंट सीधे `phocinae_ask` / `phocinae_gate` कॉल करता है, या DSH मेल खाने वाले टूल कॉल से पहले `tools/pre-execute` हुक चलाता है।
2. **स्थानीय गैर-जेनरेटिव स्कोरिंग**: `maxStateChars` (`4096`) तक सीमित संदर्भ को `timeoutMs` (`3000` ms) के भीतर स्थानीय लूपबैक `phocinae-server` एंडपॉइंट पर भेजा जाता है।
3. **निर्णय मैपिंग और ऑडिट**: स्कोर को `gate.mode`, `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`), और `gate.riskyDecision` (`deny`) के माध्यम से `allow`, `ask`, `deny`, या `escalate` में मैप किया जाता है और ऑडिटिंग सक्षम होने पर लॉग किया जाता है।

## कमांड, टूल और UI

`dsh-phocinae` दो एजेंट टूल और एक स्वचालित लाइफसाइकल हुक के माध्यम से कार्य करता है:

| सतह | नाम | उद्देश्य |
| --- | --- | --- |
| एजेंट टूल | `phocinae_ask` | कैलिब्रेटेड आत्मविश्वास और `escalate` फ़्लैग के साथ बैच हां/नहीं, एकल-विकल्प या 2–10 रेटिंग क्वेरी चलाता है |
| एजेंट टूल | `phocinae_gate` | प्रस्तावित क्रिया या टूल कॉल की स्पष्ट रूप से पूर्व-जांच करता है और जोखिम निर्णय दिखाता है |
| लाइफसाइकल हुक | `tools/pre-execute` | `gate.tools` (डिफ़ॉल्ट `['*']`) से मेल खाने वाले टूल कॉल को स्वचालित रूप से `allow` / `ask` / `deny` में मूल्यांकित करता है |

पूर्ण टूल स्कीमा और रिटर्न पेलोड के लिए [docs/configuration.md](docs/configuration.md) देखें।

## कॉन्फ़िगरेशन

सभी सेटिंग्स `cordis.patch.yml` में कॉन्फ़िगर की जाती हैं; पूर्ण स्कीमा और डिफ़ॉल्ट के लिए [docs/configuration.md](docs/configuration.md) देखें:

- **एंडपॉइंट और इन्फरेंस**: `endpoint` (`http://127.0.0.1:8155/v1/systemone`), `allowRemoteEndpoint` (`false`), `model` (`Phocinae-Largha-150M-v1`), `timeoutMs` (`3000`), `escalateAt` (`0.6`), `maxStateChars` (`4096`), `permuteChoice` (`false`)।
- **निष्पादन-पूर्व गेट (`gate.*`)**: `gate.enabled` (`true`), `gate.mode` (`harm`), `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`), `gate.tools` (`['*']`), `gate.failMode` (`closed`), `gate.riskyDecision` (`deny`), `gate.audit` (`true`)।

## सुरक्षा सीमाएं, अनुमतियां और ज्ञात सीमाएं

- **डिफ़ॉल्ट रूप से लूपबैक अनिवार्य**: जब तक आप स्पष्ट रूप से `allowRemoteEndpoint: true` सेट न करें, अनुरोध केवल लूपबैक पतों तक सीमित रहते हैं।
- **फेल-क्लोज्ड सुरक्षा**: डिफ़ॉल्ट `gate.failMode: closed` के अंतर्गत `phocinae-server` अनुपलब्ध या टाइमआउट होने पर गेट चुपचाप निष्पादन की अनुमति देने के बजाय `ask` लौटाता है।
- **मोड रिकॉल अंतर**: मूल्यांकित विनाशकारी-क्रिया रिकॉल `harm` मोड में `0.97`, `tri-state` में `0.74`, और `noul` में `0.00` है; प्रोडक्शन सुरक्षा गेटिंग के लिए `gate.mode: harm` रखें।
- **बाहरी रनटाइम**: `phocinae-server` और `Phocinae-Largha-150M-v1` मॉडल वेट्स स्वतंत्र रूप से अनुरक्षित हैं और npm पैकेज के साथ बंडल नहीं हैं।

## संगतता

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0`
- **Node.js**: `>=24.9.0 <25 || >=26.13.1`
- **Cordis ID**: `perrylink-phocinae`
- **इन्फरेंस बैकएंड**: `Phocinae-Largha-150M-v1` के साथ `/v1/systemone` सर्व करने वाला स्थानीय `phocinae-server`

## एक्सटेंशन और उन्नत उपयोग

- **सीमित टूल गेटिंग**: रीड-ओनली कॉल पर विलंबता कम करने के लिए `gate.tools` को `['*']` से घटाकर उच्च-प्रभाव वाले टूल (शेल, फ़ाइल सिस्टम लेखन, बाहरी अनुरोध) तक सीमित करें।
- **पक्षपात-रहित बहुविकल्पीय स्कोरिंग**: विकल्प-क्रम पक्षपात कम करने के लिए महत्वपूर्ण एकल-विकल्प मूल्यांकनों पर `permuteChoice: true` सक्षम करें।
- **क्रमिक रोलआउट**: ऑडिट लॉग की समीक्षा करते समय `gate.riskyDecision: ask` से शुरू करें, फिर फ़ॉल्स-पॉज़िटिव दर स्वीकार्य होने पर `deny` पर जाएं।

## सामान्य प्रश्न (FAQ)

**यदि `phocinae-server` बंद या धीमा हो तो क्या होता है?**
कॉल `timeoutMs` (डिफ़ॉल्ट रूप से 3 सेकंड) के बाद टाइमआउट हो जाती हैं, और डिफ़ॉल्ट `gate.failMode: closed` के अंतर्गत गेट `ask` पर लौट आता है ताकि आप मैन्युअल रूप से पुष्टि कर सकें।

**गेट डिफ़ॉल्ट रूप से `tri-state` या `noul` के बजाय `harm` क्यों चुनता है?**
मूल्यांकन में `harm` विनाशकारी क्रियाओं के लिए `0.97` रिकॉल प्राप्त करता है, जबकि `tri-state` `0.74` और `noul` `0.00` प्राप्त करता है, जिससे यह सबसे मजबूत डिफ़ॉल्ट सुरक्षा मोड है।

**क्या मैं LAN GPU होस्ट पर `phocinae-server` चला सकता हूं?**
हां। `cordis.patch.yml` में `allowRemoteEndpoint: true` सेट करें और `endpoint` को अपने विश्वसनीय आंतरिक होस्ट की ओर इंगित करें।

## इकोसिस्टम और अंतरसंचालनीयता

`dsh-phocinae` PerryLink DeepSeek Harness प्लगइन परिवार का हिस्सा है और बहु-स्तरीय सुरक्षा के लिए सैंडबॉक्सिंग, इंस्टॉल ऑडिटिंग और पॉलिसी-लेजर प्लगइन का पूरक है। पूर्ण PerryLink प्लगइन सूची के लिए [docs/family.md](docs/family.md) देखें।

## विकास और लाइसेंस

```bash
npm install
npm test
```

[Apache-2.0](LICENSE) लाइसेंस के अंतर्गत उपलब्ध। [`Phocinae-Largha-150M-v1`](https://huggingface.co/Phocinae/Phocinae-Largha-150M-v1) मॉडल एक स्वतंत्र परियोजना है जो अपने मूल लाइसेंस द्वारा शासित है।

<!-- automd:footer -->
