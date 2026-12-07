package astral_backend.controller;

import astral_backend.dto.RawMaterialDto;
import astral_backend.service.RawMaterialService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Lecture : tout utilisateur authentifié. Écriture : ADMIN. */
@RestController
@RequestMapping("/api/raw-materials")
@RequiredArgsConstructor
public class RawMaterialController {

    private final RawMaterialService materialService;

    @GetMapping
    public List<RawMaterialDto.Response> list(@RequestParam(name = "search", required = false) String search) {
        return materialService.list(search);
    }

    @GetMapping("/{id}")
    public RawMaterialDto.Response get(@PathVariable("id") Long id) {
        return materialService.get(id);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<RawMaterialDto.Response> create(@Valid @RequestBody RawMaterialDto.Request request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(materialService.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public RawMaterialDto.Response update(@PathVariable("id") Long id, @Valid @RequestBody RawMaterialDto.Request request) {
        return materialService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable("id") Long id) {
        materialService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
