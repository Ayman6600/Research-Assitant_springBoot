package com.research.research_assistant;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.reactive.function.client.WebClient;
import tools.jackson.databind.ObjectMapper;

import java.util.Map;
import java.util.Objects;

@Service
public class researchservice {

    @Value("${gemini.api.url}")
    private String geminiapiurl;

    @Value("${gemini.api.key}")
    private String geminiapikey;

    private final WebClient webClient;
    private final ObjectMapper objectMapper;

    public researchservice(ObjectMapper objectMapper) {
        this.webClient = WebClient.builder().build();
        this.objectMapper = objectMapper;
    }


    public String proccescontent(researchrequest request) {
        //build the prompt
        String prompt= buildprompt(request);
        //query the AI api
        java.util.List<Map<String, Object>> partsList = new java.util.ArrayList<>();
        partsList.add(Map.of("text", prompt));

        if (request.getFileData() != null && request.getFileMimeType() != null) {
            partsList.add(Map.of(
                "inlineData", Map.of(
                    "mimeType", request.getFileMimeType(),
                    "data", request.getFileData()
                )
            ));
        }

        Map<String, Object> requestbody = Map.of(
                "contents", new Object[]{
                        Map.of("parts", partsList)
                }
        );

        try {
            String response = webClient.post()
                    .uri(geminiapiurl + geminiapikey)
                    .bodyValue(requestbody)
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();

            return extractTextfromResponse(response);
        } catch (org.springframework.web.reactive.function.client.WebClientResponseException e) {
            return "API Error: " + e.getResponseBodyAsString();
        } catch (Exception e) {
            return "API Error: Please check if your Gemini API key is correct. Details: " + e.getMessage();
        }
    }

    private String extractTextfromResponse(String response) {
        try {
            geminiresponse Geminiresponse = objectMapper.readValue(response, geminiresponse.class);
            if (Geminiresponse != null && Geminiresponse.getCandidates() != null && !Geminiresponse.getCandidates().isEmpty()) {
                geminiresponse.Candidate firstCandidate = Geminiresponse.getCandidates().get(0);
                if (firstCandidate.getContent() != null && firstCandidate.getContent().getParts() != null && !firstCandidate.getContent().getParts().isEmpty()) {
                    return firstCandidate.getContent().getParts().get(0).getText();
                }
            }
            return "No content found in response.";
        } catch (Exception e) {
            return "Error message " + e.getMessage();
        }
    }

    private  String buildprompt(@RequestBody researchrequest request){
        StringBuilder prompt = new StringBuilder();
        switch (request.getOperation()){
            case "summarize":
                prompt.append("Provide a clean and concise summary of the following text in a few sentences:\n\n");
                break;
            case "suggest":
                prompt.append("Based on the following content, suggest related topics and further reading:\n\n");
                break;
            case "dialectic":
                prompt.append("Perform a thorough Dialectical & Multi-Perspective Analysis on the following content. ")
                      .append("Your response MUST be a single, valid JSON object with the following structure:\n")
                      .append("{\n")
                      .append("  \"claims\": [\n")
                      .append("    { \"claim\": \"central claim or assertion\", \"pro\": \"supporting arguments and evidence\", \"con\": \"refutations, caveats, or counter-arguments\" }\n")
                      .append("  ],\n")
                      .append("  \"perspectives\": {\n")
                      .append("    \"optimistic\": \"a supportive, highly forward-looking perspective on the topic\",\n")
                      .append("    \"critical\": \"a skeptical, devil's advocate critique\",\n")
                      .append("    \"empirical\": \"a scientific, data-driven, evidence-centric perspective\",\n")
                      .append("    \"actionable\": \"a practical, real-world implementation lens\"\n")
                      .append("  },\n")
                      .append("  \"fallacies\": [\"detected fallacy or gap 1\", ...],\n")
                      .append("  \"synthesis\": \"overall dialectical synthesis and resolution\"\n")
                      .append("}\n\n")
                      .append("Provide only the raw JSON. Do not include markdown code block formatting (like ```json ... ```) or any trailing explanations outside the JSON object.\n\n")
                      .append("Content:\n");
                break;
            default:
                throw new IllegalArgumentException("Unknown operation: " + request.getOperation());
        }

        prompt.append(request.getContent());
        return prompt.toString();
    }
}
