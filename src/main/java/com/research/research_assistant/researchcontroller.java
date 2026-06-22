package com.research.research_assistant;

import lombok.AllArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/research")
@CrossOrigin(origins = "*")
@AllArgsConstructor
public class researchcontroller {

    private  final researchservice researchservice;

    @PostMapping("/process")
    public ResponseEntity<String> processcontent(
            @RequestParam(value = "content", required = false) String content,
            @RequestParam("operation") String operation,
            @RequestParam(value = "file", required = false) org.springframework.web.multipart.MultipartFile file
    ){
        researchrequest request = new researchrequest();
        request.setContent(content == null ? "" : content);
        request.setOperation(operation);
        
        if (file != null && !file.isEmpty()) {
            try {
                request.setFileData(java.util.Base64.getEncoder().encodeToString(file.getBytes()));
                request.setFileMimeType(file.getContentType());
            } catch (Exception e) {
                return ResponseEntity.badRequest().body("Failed to read uploaded file");
            }
        }
        
        String result = researchservice.proccescontent(request);
        return ResponseEntity.ok(result);
    }
}
