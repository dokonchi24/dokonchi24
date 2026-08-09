package com.possaas;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class PosSaasApplication {

  public static void main(String[] args) {
    SpringApplication.run(PosSaasApplication.class, args);
  }
}
